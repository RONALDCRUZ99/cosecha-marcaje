/**
 * Conciliación, pre-planilla y "Enviar a reporte". Un reporte es una FOTO: guarda los
 * parámetros, la pre-planilla y el paquete para el ERP tal como estaban al crearlo, así que
 * cambiar la configuración después no lo altera.
 */
import { conciliar, type FilaConciliacion } from '@compartido/conciliacion'
import { esFechaValida } from '@compartido/mapeo/fechas'
import { armarPaquete, type PaqueteCosecha } from '@compartido/paquete'
import { calcularPreplanilla, type Preplanilla } from '@compartido/preplanilla'
import type { Fecha, Id } from '@compartido/tipos'
import type { Almacen } from '../almacen/almacen'
import type { ConfiguracionCosecha } from '../datos/generador'
import type { RepositorioDatos } from '../datos/repositorio'

export type EstadoEnvio = 'pendiente' | 'enviado' | 'rechazado' | 'error' | 'requiere-revision'

export interface Reporte {
  id: string
  desde: Fecha
  hasta: Fecha
  creado: string
  usuarioId: Id
  estado: 'vigente' | 'anulado'
  estadoEnvio: EstadoEnvio
  parametros: ConfiguracionCosecha
  preplanilla: Preplanilla
  conciliacion: (FilaConciliacion & { loteNombre: string })[]
  paquete: PaqueteCosecha
  advertencias: string[]
}

export class ErrorReporte extends Error {
  constructor(
    mensaje: string,
    readonly estadoHttp: 400 | 404 | 409,
  ) {
    super(mensaje)
  }
}

const COLECCION = 'reportes'
const MAXIMO_DIAS = 31

export class Reportes {
  constructor(
    private readonly almacen: Almacen,
    private readonly datos: RepositorioDatos,
    private readonly reloj: () => Date,
  ) {}

  async conciliacion(desde: Fecha, hasta: Fecha) {
    validarRango(desde, hasta)
    const [catalogos, configuracion, jabas, partes] = await Promise.all([
      this.datos.catalogos(),
      this.configuracion(),
      this.datos.jabas(),
      this.datos.partes(),
    ])
    const enRango = (f: Fecha) => f >= desde && f <= hasta
    const nombres = new Map((catalogos?.lotes ?? []).map((l) => [l.id, l.nombre]))
    return conciliar(
      partes.filter((p) => enRango(p.fecha)),
      jabas.filter((j) => enRango(j.fecha)),
      configuracion.toleranciaConciliacion,
    ).map((f) => ({ ...f, loteNombre: nombres.get(f.loteId) ?? f.loteId }))
  }

  async preplanilla(desde: Fecha, hasta: Fecha): Promise<Preplanilla> {
    validarRango(desde, hasta)
    const [configuracion, trabajadores, jabas, horas] = await Promise.all([
      this.configuracion(),
      this.datos.trabajadores(),
      this.datos.jabas(),
      this.datos.horas(),
    ])
    const enRango = (f: Fecha) => f >= desde && f <= hasta
    return calcularPreplanilla({
      trabajadores,
      jabas: jabas.filter((j) => enRango(j.fecha)),
      horas: horas.filter((h) => enRango(h.fecha)),
      parametros: configuracion.parametrosPago,
      pesoPromedioKg: configuracion.pesoPromedioKg,
    })
  }

  async crear(desde: Fecha, hasta: Fecha, usuarioId: Id): Promise<Reporte> {
    validarRango(desde, hasta)
    const reportes = await this.listar()
    const solapado = reportes.find(
      (r) => r.estado === 'vigente' && r.desde <= hasta && desde <= r.hasta,
    )
    if (solapado) {
      throw new ErrorReporte(
        `Ya existe el reporte ${solapado.id} (${solapado.desde} a ${solapado.hasta}) para esas fechas; anúlelo primero si no fue enviado`,
        409,
      )
    }

    const [configuracion, catalogos, trabajadores, jabas, horas] = await Promise.all([
      this.configuracion(),
      this.datos.catalogos(),
      this.datos.trabajadores(),
      this.datos.jabas(),
      this.datos.horas(),
    ])
    const id = `REP-${String(reportes.length + 1).padStart(6, '0')}`
    const preplanilla = await this.preplanilla(desde, hasta)
    const conciliacion = await this.conciliacion(desde, hasta)
    const { paquete, advertencias } = armarPaquete({
      id,
      empresaId: catalogos?.empresa.id ?? 'E1',
      desde,
      hasta,
      trabajadores,
      jabas,
      horas,
      parametros: configuracion.parametrosPago,
    })
    if (paquete.detalle.length === 0) {
      throw new ErrorReporte('No hay jabas registradas en esas fechas', 400)
    }

    const aRevisar = conciliacion.filter((f) => f.estado !== 'ok').length
    if (aRevisar > 0) advertencias.unshift(`${aRevisar} lote(s) por revisar en la conciliación`)
    const sinHoras = preplanilla.filas.filter((f) => f.diasSinHoras > 0).length
    if (sinHoras > 0) advertencias.push(`${sinHoras} trabajador(es) con jabas pero sin horas`)

    const reporte: Reporte = {
      id,
      desde,
      hasta,
      creado: this.reloj().toISOString(),
      usuarioId,
      estado: 'vigente',
      estadoEnvio: 'pendiente',
      parametros: configuracion,
      preplanilla,
      conciliacion,
      paquete,
      advertencias,
    }
    reportes.push(reporte)
    await this.almacen.escribir(COLECCION, reportes)
    return reporte
  }

  async listar(): Promise<Reporte[]> {
    return this.almacen.leer<Reporte[]>(COLECCION, () => [])
  }

  async obtener(id: string): Promise<Reporte> {
    const reporte = (await this.listar()).find((r) => r.id === id)
    if (!reporte) throw new ErrorReporte('Reporte no encontrado', 404)
    return reporte
  }

  async actualizar(reporte: Reporte): Promise<void> {
    const reportes = await this.listar()
    const i = reportes.findIndex((r) => r.id === reporte.id)
    if (i === -1) throw new ErrorReporte('Reporte no encontrado', 404)
    reportes[i] = reporte
    await this.almacen.escribir(COLECCION, reportes)
  }

  async anular(id: string): Promise<Reporte> {
    const reporte = await this.obtener(id)
    if (reporte.estadoEnvio === 'enviado') {
      throw new ErrorReporte('Un reporte ya enviado al ERP no se puede anular', 409)
    }
    reporte.estado = 'anulado'
    await this.actualizar(reporte)
    return reporte
  }

  /** Días incluidos en reportes vigentes ya enviados al ERP. */
  async fechasEnviadas(): Promise<Set<Fecha>> {
    const fechas = new Set<Fecha>()
    for (const r of await this.listar()) {
      if (r.estado !== 'vigente' || r.estadoEnvio !== 'enviado') continue
      for (const j of r.paquete.detalle) fechas.add(j.fecha)
      for (let f = r.desde; f <= r.hasta; f = diaSiguiente(f)) fechas.add(f)
    }
    return fechas
  }

  private async configuracion(): Promise<ConfiguracionCosecha> {
    const c = await this.datos.configuracion()
    if (!c) throw new ErrorReporte('Aún no hay configuración cargada', 409)
    return c
  }
}

export function validarRango(desde: unknown, hasta: unknown): asserts desde is Fecha {
  if (!esFechaValida(desde, 'AAAA-MM-DD') || !esFechaValida(hasta, 'AAAA-MM-DD')) {
    throw new ErrorReporte('desde y hasta deben ser fechas AAAA-MM-DD', 400)
  }
  const d = desde as string
  const h = hasta as string
  if (d > h) throw new ErrorReporte('desde no puede ser posterior a hasta', 400)
  const dias = (Date.parse(`${h}T00:00:00Z`) - Date.parse(`${d}T00:00:00Z`)) / 86_400_000 + 1
  if (dias > MAXIMO_DIAS)
    throw new ErrorReporte(`El rango no puede superar ${MAXIMO_DIAS} días`, 400)
}

function diaSiguiente(fecha: Fecha): Fecha {
  return new Date(Date.parse(`${fecha}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10)
}
