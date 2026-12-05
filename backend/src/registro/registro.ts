/**
 * Recepción de lo registrado en campo. Los dispositivos (APK, web móvil, PDA) trabajan sin
 * conexión y envían "lotes" cuando pueden. Un lote puede llegar dos veces (el dispositivo no
 * supo si el primero llegó): por eso cada lote trae un id y cada jaba el suyo, y nada se
 * duplica.
 *
 * El servidor valida todo de nuevo: el dispositivo no es la fuente de verdad.
 */
import { createHash } from 'node:crypto'
import { esFechaValida } from '@compartido/mapeo/fechas'
import type {
  EventoLog,
  Jaba,
  OrigenLectura,
  ParteDiario,
  RegistroHoras,
  TipoEvento,
  Usuario,
} from '@compartido/tipos'
import type { Almacen } from '../almacen/almacen'
import type { RepositorioDatos } from '../datos/repositorio'
import type { Bitacora } from '../log/bitacora'

export type JabaEntrante = Pick<
  Jaba,
  | 'id'
  | 'sku'
  | 'trabajadorId'
  | 'fecha'
  | 'fechaHora'
  | 'fundoId'
  | 'loteId'
  | 'centroCostoId'
  | 'actividadId'
  | 'laborId'
  | 'origen'
>

export interface LoteCampo {
  /** Id único que genera el dispositivo para este envío (idempotencia). */
  idLote: string
  dispositivo: string
  jabas?: JabaEntrante[]
  horas?: RegistroHoras[]
  partes?: Omit<ParteDiario, 'encargadoId'>[]
  anulaciones?: { jabaId: string; motivo: string }[]
  /** Lecturas registradas en el dispositivo (incluidas las rechazadas), para la bitácora. */
  eventos?: { tipo: TipoEvento; fechaHora: string; detalle: EventoLog['detalle'] }[]
}

export interface Rechazo {
  tipo: 'jaba' | 'horas' | 'parte' | 'anulacion' | 'evento'
  id: string
  motivo: string
}

export interface ResultadoLote {
  idLote: string
  duplicado: boolean
  aceptadas: { jabas: number; horas: number; partes: number; anulaciones: number; eventos: number }
  /** Jabas que ya estaban registradas (reenvío del mismo dispositivo): no es un error. */
  repetidas: number
  rechazos: Rechazo[]
}

const MAXIMO_POR_LOTE = 5000
const EVENTOS_DE_LECTURA = new Set<TipoEvento>([
  'lectura-trabajador',
  'lectura-jaba',
  'lectura-repetida',
  'lectura-rechazada',
])

export class ErrorRegistro extends Error {
  constructor(
    mensaje: string,
    readonly estadoHttp: 400 | 409,
  ) {
    super(mensaje)
  }
}

interface LoteProcesado {
  huella: string
  resultado: ResultadoLote
}

export interface DependenciasRegistro {
  almacen: Almacen
  datos: RepositorioDatos
  bitacora: Bitacora
  /** Fechas ya enviadas al ERP: sus jabas no se pueden anular. */
  fechasEnviadas: () => Promise<Set<string>>
}

export class RegistroCampo {
  constructor(private readonly deps: DependenciasRegistro) {}

  async recibir(lote: LoteCampo, usuario: Usuario): Promise<ResultadoLote> {
    validarForma(lote)
    const huella = createHash('sha256').update(JSON.stringify(lote)).digest('hex')
    const procesados = await this.deps.almacen.leer<Record<string, LoteProcesado>>(
      'registro-lotes',
      () => ({}),
    )
    const previo = procesados[lote.idLote]
    if (previo) {
      if (previo.huella !== huella) {
        throw new ErrorRegistro('El idLote ya se usó con un contenido distinto', 409)
      }
      return { ...previo.resultado, duplicado: true }
    }

    const [catalogos, trabajadores, configuracion, jabas, horas, partes] = await Promise.all([
      this.deps.datos.catalogos(),
      this.deps.datos.trabajadores(),
      this.deps.datos.configuracion(),
      this.deps.datos.jabas(),
      this.deps.datos.horas(),
      this.deps.datos.partes(),
    ])
    if (!catalogos || !configuracion) {
      throw new ErrorRegistro('El sistema aún no tiene catálogos cargados', 409)
    }

    const resultado: ResultadoLote = {
      idLote: lote.idLote,
      duplicado: false,
      aceptadas: { jabas: 0, horas: 0, partes: 0, anulaciones: 0, eventos: 0 },
      repetidas: 0,
      rechazos: [],
    }
    const rechazar = (tipo: Rechazo['tipo'], id: string, motivo: string) =>
      resultado.rechazos.push({ tipo, id, motivo })

    const porTrabajador = new Map(trabajadores.map((t) => [t.id, t]))
    const porLote = new Map(catalogos.lotes.map((l) => [l.id, l]))
    const porActividad = new Map(catalogos.actividades.map((a) => [a.id, a]))
    const porLabor = new Map(catalogos.labores.map((l) => [l.id, l]))
    const patronSku = new RegExp(configuracion.lectura.patronSku)
    const porId = new Map(jabas.map((j) => [j.id, j]))
    const porSku = new Map(jabas.map((j) => [j.sku, j]))

    // ── Jabas ────────────────────────────────────────────────────────────────
    for (const j of lote.jabas ?? []) {
      const ya = porId.get(j.id)
      if (ya) {
        if (ya.sku === j.sku) resultado.repetidas++
        else rechazar('jaba', j.id, 'id-de-jaba-reutilizado')
        continue
      }
      const motivo = motivoRechazoJaba(j, {
        patronSku,
        porTrabajador,
        porLote,
        porActividad,
        porLabor,
      })
      if (motivo) {
        rechazar('jaba', j.id, motivo)
        continue
      }
      if (porSku.has(j.sku)) {
        rechazar('jaba', j.id, 'sku-ya-registrado')
        continue
      }
      const nueva: Jaba = {
        id: j.id,
        sku: j.sku,
        trabajadorId: j.trabajadorId,
        fecha: j.fecha,
        fechaHora: j.fechaHora,
        fundoId: j.fundoId,
        loteId: j.loteId,
        centroCostoId: j.centroCostoId,
        actividadId: j.actividadId,
        laborId: j.laborId,
        origen: j.origen,
        usuarioId: usuario.id,
        dispositivo: lote.dispositivo,
        anulada: false,
      }
      jabas.push(nueva)
      porId.set(nueva.id, nueva)
      porSku.set(nueva.sku, nueva)
      resultado.aceptadas.jabas++
    }

    // ── Anulaciones ─────────────────────────────────────────────────────────
    const enviadas =
      (lote.anulaciones?.length ?? 0) > 0 ? await this.deps.fechasEnviadas() : new Set<string>()
    for (const a of lote.anulaciones ?? []) {
      const motivo = motivoRechazoAnulacion(a, porId.get(a.jabaId), usuario, enviadas)
      if (motivo) {
        rechazar('anulacion', a.jabaId, motivo)
        continue
      }
      const jaba = porId.get(a.jabaId) as Jaba
      jaba.anulada = true
      jaba.motivoAnulacion = a.motivo.trim()
      resultado.aceptadas.anulaciones++
    }

    // ── Horas (la última versión del día reemplaza a la anterior) ───────────
    for (const h of lote.horas ?? []) {
      const id = `${h.trabajadorId}|${h.fecha}`
      if (!porTrabajador.has(h.trabajadorId)) rechazar('horas', id, 'trabajador-no-encontrado')
      else if (!esFechaValida(h.fecha, 'AAAA-MM-DD')) rechazar('horas', id, 'fecha-invalida')
      else if (!Number.isInteger(h.minutos) || h.minutos < 0 || h.minutos > 24 * 60) {
        rechazar('horas', id, 'minutos-invalidos')
      } else {
        const i = horas.findIndex((x) => x.trabajadorId === h.trabajadorId && x.fecha === h.fecha)
        const registro = { trabajadorId: h.trabajadorId, fecha: h.fecha, minutos: h.minutos }
        if (i === -1) horas.push(registro)
        else horas[i] = registro
        resultado.aceptadas.horas++
      }
    }

    // ── Partes diarios (uno por fecha, lote y encargado) ─────────────────────
    for (const p of lote.partes ?? []) {
      const id = `${p.fecha}|${p.loteId}`
      const l = porLote.get(p.loteId)
      if (!l) rechazar('parte', id, 'lote-no-encontrado')
      else if (!l.centroCostoIds.includes(p.centroCostoId)) {
        rechazar('parte', id, 'centro-de-costo-no-pertenece-al-lote')
      } else if (!esFechaValida(p.fecha, 'AAAA-MM-DD')) rechazar('parte', id, 'fecha-invalida')
      else if (![p.personas, p.jabasEstimadas].every((n) => Number.isInteger(n) && n >= 0)) {
        rechazar('parte', id, 'cantidades-invalidas')
      } else {
        const registro: ParteDiario = {
          fecha: p.fecha,
          loteId: p.loteId,
          centroCostoId: p.centroCostoId,
          personas: p.personas,
          jabasEstimadas: p.jabasEstimadas,
          encargadoId: usuario.id,
        }
        const i = partes.findIndex(
          (x) => x.fecha === p.fecha && x.loteId === p.loteId && x.encargadoId === usuario.id,
        )
        if (i === -1) partes.push(registro)
        else partes[i] = registro
        resultado.aceptadas.partes++
      }
    }

    await Promise.all([
      this.deps.datos.guardarJabas(jabas),
      this.deps.datos.guardarHoras(horas),
      this.deps.datos.guardarPartes(partes),
    ])

    // ── Eventos de lectura del dispositivo → bitácora ────────────────────────
    for (const e of (lote.eventos ?? []).slice(0, 500)) {
      if (!EVENTOS_DE_LECTURA.has(e.tipo)) {
        rechazar('evento', e.tipo, 'tipo-de-evento-no-permitido')
        continue
      }
      await this.deps.bitacora.registrar({
        tipo: e.tipo,
        usuarioId: usuario.id,
        dispositivo: lote.dispositivo,
        detalle: { ...e.detalle, fechaHoraDispositivo: String(e.fechaHora) },
      })
      resultado.aceptadas.eventos++
    }

    await this.deps.bitacora.registrar({
      tipo: 'lote-campo',
      usuarioId: usuario.id,
      dispositivo: lote.dispositivo,
      detalle: {
        idLote: lote.idLote,
        jabas: resultado.aceptadas.jabas,
        repetidas: resultado.repetidas,
        rechazos: resultado.rechazos.length,
      },
    })

    procesados[lote.idLote] = { huella, resultado }
    await this.deps.almacen.escribir('registro-lotes', procesados)
    return resultado
  }

  /** Anulación desde administración (cualquier jaba, con motivo). */
  async anularComoAdmin(jabaId: string, motivo: string, usuario: Usuario): Promise<Jaba> {
    const jabas = await this.deps.datos.jabas()
    const jaba = jabas.find((j) => j.id === jabaId)
    const error = motivoRechazoAnulacion(
      { jabaId, motivo },
      jaba,
      usuario,
      await this.deps.fechasEnviadas(),
    )
    if (error === 'jaba-no-encontrada') throw new ErrorRegistro('Jaba no encontrada', 400)
    if (error) throw new ErrorRegistro(`No se puede anular: ${error}`, 409)
    const anulada = jaba as Jaba
    anulada.anulada = true
    anulada.motivoAnulacion = motivo.trim()
    await this.deps.datos.guardarJabas(jabas)
    await this.deps.bitacora.registrar({
      tipo: 'jaba-anulada',
      usuarioId: usuario.id,
      dispositivo: 'web-admin',
      detalle: { jabaId, sku: anulada.sku, motivo: anulada.motivoAnulacion },
    })
    return anulada
  }
}

function validarForma(lote: LoteCampo): void {
  if (typeof lote !== 'object' || lote === null) throw new ErrorRegistro('Cuerpo inválido', 400)
  if (typeof lote.idLote !== 'string' || lote.idLote.trim() === '' || lote.idLote.length > 100) {
    throw new ErrorRegistro('Falta idLote', 400)
  }
  if (typeof lote.dispositivo !== 'string' || lote.dispositivo.trim() === '') {
    throw new ErrorRegistro('Falta dispositivo', 400)
  }
  for (const clave of ['jabas', 'horas', 'partes', 'anulaciones', 'eventos'] as const) {
    const lista = lote[clave]
    if (lista === undefined) continue
    if (!Array.isArray(lista)) throw new ErrorRegistro(`${clave} debe ser una lista`, 400)
    if (lista.length > MAXIMO_POR_LOTE) {
      throw new ErrorRegistro(`${clave}: máximo ${MAXIMO_POR_LOTE} por lote`, 400)
    }
  }
}

const ORIGENES = new Set<OrigenLectura>(['qr', 'manual'])

function motivoRechazoJaba(
  j: JabaEntrante,
  c: {
    patronSku: RegExp
    porTrabajador: Map<string, { estado: string }>
    porLote: Map<string, { fundoId: string; centroCostoIds: string[] }>
    porActividad: Map<string, { habilitada: boolean }>
    porLabor: Map<string, { actividadId: string }>
  },
): string | undefined {
  if (typeof j.id !== 'string' || j.id === '' || j.id.length > 64) return 'id-invalido'
  if (typeof j.sku !== 'string' || !c.patronSku.test(j.sku)) return 'sku-formato-invalido'
  if (!esFechaValida(j.fecha, 'AAAA-MM-DD')) return 'fecha-invalida'
  if (
    typeof j.fechaHora !== 'string' ||
    !j.fechaHora.startsWith(j.fecha) ||
    Number.isNaN(Date.parse(j.fechaHora))
  ) {
    return 'fecha-hora-invalida'
  }
  if (!ORIGENES.has(j.origen)) return 'origen-invalido'
  const trabajador = c.porTrabajador.get(j.trabajadorId)
  if (!trabajador) return 'trabajador-no-encontrado'
  if (trabajador.estado !== 'activo') return 'trabajador-no-activo'
  const lote = c.porLote.get(j.loteId)
  if (!lote) return 'lote-no-encontrado'
  if (lote.fundoId !== j.fundoId) return 'lote-no-pertenece-al-fundo'
  if (!lote.centroCostoIds.includes(j.centroCostoId)) return 'centro-de-costo-no-pertenece-al-lote'
  const actividad = c.porActividad.get(j.actividadId)
  if (!actividad) return 'actividad-no-encontrada'
  if (!actividad.habilitada) return 'actividad-no-habilitada'
  const labor = c.porLabor.get(j.laborId)
  if (!labor) return 'labor-no-encontrada'
  if (labor.actividadId !== j.actividadId) return 'labor-no-pertenece-a-la-actividad'
  return undefined
}

/**
 * Reglas de anulación (por defecto, pendientes de confirmar con el negocio):
 * - siempre con motivo;
 * - el usuario de campo solo anula sus propias jabas; el administrador, cualquiera;
 * - nadie anula jabas de un día ya enviado al ERP (el ERP no se enteraría).
 */
function motivoRechazoAnulacion(
  a: { jabaId: string; motivo: string },
  jaba: Jaba | undefined,
  usuario: Usuario,
  fechasEnviadas: Set<string>,
): string | undefined {
  if (!jaba) return 'jaba-no-encontrada'
  if (typeof a.motivo !== 'string' || a.motivo.trim().length < 3) return 'falta-motivo'
  if (jaba.anulada) return 'ya-anulada'
  if (usuario.rol !== 'admin' && jaba.usuarioId !== usuario.id) return 'jaba-de-otro-usuario'
  if (fechasEnviadas.has(jaba.fecha)) return 'dia-ya-enviado-al-erp'
  return undefined
}
