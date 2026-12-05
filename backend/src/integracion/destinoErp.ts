/**
 * Destino ERP: convierte el paquete de un reporte al contrato del ERP con el perfil de
 * salida y lo envía.
 *
 *   leer contrato del ERP → ¿cambió? → mapear → enviar con clave de idempotencia → acuse
 *
 * - El contrato (JSON Schema) se lee del ERP en cada envío: si cambió en algo que el perfil
 *   usa, no se envía y se pide revisar.
 * - La clave de idempotencia es estable mientras el contenido no cambie: un reintento nunca
 *   duplica el envío en el ERP.
 */
import { createHash, randomUUID } from 'node:crypto'
import { aplicarPerfil, validarPerfil } from '@compartido/mapeo/aplicar'
import {
  compararEsquemas,
  esCambioRelevante,
  esquemaDesdeJsonSchema,
  huellaEsquema,
} from '@compartido/mapeo/esquema'
import type { ErrorMapeo, Esquema, PerfilMapeo } from '@compartido/mapeo/tipos'
import type { Usuario } from '@compartido/tipos'
import type { Almacen } from '../almacen/almacen'
import type { ConfigExternos } from '../config'
import type { Bitacora } from '../log/bitacora'
import { ErrorReporte, type Reportes } from '../reportes/reportes'
import {
  enmascarar,
  enviarJson,
  ErrorIntegracion,
  esReintentable,
  obtenerJson,
  type Autenticacion,
  type DependenciasHttp,
} from './clienteHttp'
import type { RepositorioPerfiles } from './perfiles'

export const PERFIL_ERP = 'erp-parte-cosecha'

export interface ConfigDestinoErp {
  conexion: {
    urlBase: string
    autenticacion: Autenticacion
    tiempoMaxMs: number
    reintentos: number
  }
  /** Ruta donde el ERP publica su contrato (JSON Schema). */
  rutaEsquema: string
  rutaEnvio: string
  cabeceraIdempotencia: string
}

export type EstadoEnvioErp = 'enviado' | 'rechazado' | 'error' | 'requiere-revision'

export interface EnvioErp {
  id: string
  reporteId: string
  estado: EstadoEnvioErp
  claveIdempotencia: string
  huellaContenido: string
  /** Llamadas HTTP de este último intento (incluidos reintentos automáticos). */
  intentos: number
  /** Veces que se pidió enviar este reporte. */
  envios: number
  registros: number
  mensaje: string
  errores: ErrorMapeo[]
  respuesta?: unknown
  creado: string
  actualizado: string
}

const COLECCION_CONFIG = 'integracion-erp'
const COLECCION_ENVIOS = 'envios-erp'

export function configErpPredeterminada(externos: ConfigExternos): ConfigDestinoErp {
  return {
    conexion: {
      urlBase: externos.erpUrl,
      autenticacion: { tipo: 'bearer', token: externos.erpApiKey },
      tiempoMaxMs: 15_000,
      reintentos: 3,
    },
    rutaEsquema: 'esquema',
    rutaEnvio: 'partes-cosecha',
    cabeceraIdempotencia: 'Idempotency-Key',
  }
}

export function configErpPublica(c: ConfigDestinoErp): ConfigDestinoErp {
  const a = c.conexion.autenticacion
  const oculta =
    a.tipo === 'bearer'
      ? { ...a, token: enmascarar(a.token) }
      : a.tipo === 'apiKey'
        ? { ...a, valor: enmascarar(a.valor) }
        : a.tipo === 'basica'
          ? { ...a, clave: enmascarar(a.clave) }
          : a
  return { ...c, conexion: { ...c.conexion, autenticacion: oculta } }
}

export interface DependenciasDestino {
  almacen: Almacen
  externos: ConfigExternos
  perfiles: RepositorioPerfiles
  reportes: Reportes
  bitacora: Bitacora
  http: DependenciasHttp
  reloj: () => Date
}

export class DestinoErp {
  constructor(private readonly deps: DependenciasDestino) {}

  async configuracion(): Promise<ConfigDestinoErp> {
    return this.deps.almacen.leer(COLECCION_CONFIG, () =>
      configErpPredeterminada(this.deps.externos),
    )
  }

  async guardarConfiguracion(c: ConfigDestinoErp): Promise<void> {
    await this.deps.almacen.escribir(COLECCION_CONFIG, c)
  }

  async restaurar(): Promise<void> {
    await this.deps.almacen.escribir(COLECCION_CONFIG, configErpPredeterminada(this.deps.externos))
    await this.deps.almacen.escribir(COLECCION_ENVIOS, [])
  }

  async envios(): Promise<EnvioErp[]> {
    return this.deps.almacen.leer<EnvioErp[]>(COLECCION_ENVIOS, () => [])
  }

  /** Lee el contrato que publica el ERP (para el mapeador y antes de cada envío). */
  async leerContrato(): Promise<Esquema> {
    const config = await this.configuracion()
    const jsonSchema = await obtenerJson(config.conexion, config.rutaEsquema, this.deps.http)
    if (typeof jsonSchema !== 'object' || jsonSchema === null) {
      throw new ErrorIntegracion('El ERP no devolvió un esquema válido')
    }
    return esquemaDesdeJsonSchema(jsonSchema)
  }

  async enviar(reporteId: string, usuario: Usuario): Promise<EnvioErp> {
    const reporte = await this.deps.reportes.obtener(reporteId)
    if (reporte.estado !== 'vigente') {
      throw new ErrorReporte('El reporte está anulado', 409)
    }
    if (reporte.estadoEnvio === 'enviado') {
      throw new ErrorReporte('El reporte ya fue enviado al ERP', 409)
    }

    const config = await this.configuracion()
    const envios = await this.envios()
    const previo = envios.find((e) => e.reporteId === reporte.id)
    const ahora = this.deps.reloj().toISOString()
    const base = {
      id: previo?.id ?? `ENV-${String(envios.length + 1).padStart(6, '0')}`,
      reporteId: reporte.id,
      envios: (previo?.envios ?? 0) + 1,
      registros: reporte.paquete.detalle.length,
      creado: previo?.creado ?? ahora,
      actualizado: ahora,
    }

    const terminar = async (envio: EnvioErp) => {
      const i = envios.findIndex((e) => e.id === envio.id)
      if (i === -1) envios.push(envio)
      else envios[i] = envio
      await this.deps.almacen.escribir(COLECCION_ENVIOS, envios)
      await this.deps.reportes.actualizar({ ...reporte, estadoEnvio: envio.estado })
      await this.deps.bitacora.registrar({
        tipo: 'envio-erp',
        usuarioId: usuario.id,
        dispositivo: 'web-admin',
        detalle: {
          reporte: reporte.id,
          estado: envio.estado,
          intentos: envio.intentos,
          mensaje: envio.mensaje,
        },
      })
      return envio
    }
    const sinEnviar = (
      estado: EstadoEnvioErp,
      mensaje: string,
      errores: ErrorMapeo[] = [],
    ): EnvioErp => ({
      ...base,
      estado,
      mensaje,
      errores,
      intentos: 0,
      claveIdempotencia: previo?.claveIdempotencia ?? '',
      huellaContenido: previo?.huellaContenido ?? '',
    })

    // 1. Contrato del ERP y perfil de salida
    let perfil: PerfilMapeo
    try {
      perfil = await this.perfilVigente(await this.leerContrato())
    } catch (error) {
      if (error instanceof ErrorIntegracion) {
        return terminar(sinEnviar('error', `No se pudo leer el contrato del ERP: ${error.message}`))
      }
      if (error instanceof PerfilNoVigente) {
        return terminar(sinEnviar('requiere-revision', error.message, error.errores))
      }
      throw error
    }

    // 2. Mapear el paquete al contrato del ERP
    const { valor, errores } = aplicarPerfil(perfil, reporte.paquete)
    if (errores.length > 0) {
      return terminar(
        sinEnviar(
          'rechazado',
          'El paquete no cumple el contrato del ERP (no se envió)',
          errores.slice(0, 50),
        ),
      )
    }

    // 3. Enviar con clave de idempotencia estable mientras el contenido no cambie
    const huellaContenido = createHash('sha256').update(JSON.stringify(valor)).digest('hex')
    const claveIdempotencia =
      previo && previo.huellaContenido === huellaContenido && previo.claveIdempotencia
        ? previo.claveIdempotencia
        : randomUUID()
    const comun = { ...base, claveIdempotencia, huellaContenido }

    try {
      const r = await enviarJson(
        config.conexion,
        config.rutaEnvio,
        valor,
        { [config.cabeceraIdempotencia]: claveIdempotencia },
        this.deps.http,
      )
      return terminar({
        ...comun,
        estado: 'enviado',
        intentos: r.intentos,
        mensaje: `Recibido por el ERP (HTTP ${r.estadoHttp})`,
        errores: [],
        respuesta: r.cuerpo,
      })
    } catch (error) {
      if (!(error instanceof ErrorIntegracion)) throw error
      const reintentable = esReintentable(error)
      return terminar({
        ...comun,
        estado: reintentable ? 'error' : 'rechazado',
        intentos: error.intentos ?? 1,
        mensaje: reintentable
          ? `El ERP no respondió; puede reintentar. ${error.message}`
          : `El ERP rechazó el envío (HTTP ${error.estadoHttp})`,
        errores: erroresDelErp(error.cuerpo),
        ...(error.cuerpo !== undefined ? { respuesta: error.cuerpo } : {}),
      })
    }
  }

  /**
   * Perfil de salida listo para enviar contra el contrato actual del ERP. La primera vez lo
   * calibra; después, si el contrato cambió en algo que el perfil usa, lo bloquea.
   */
  private async perfilVigente(contrato: Esquema): Promise<PerfilMapeo> {
    const perfil = await this.deps.perfiles.obtener(PERFIL_ERP)
    if (!perfil) throw new PerfilNoVigente(`No existe el perfil ${PERFIL_ERP}`, [])
    const huella = huellaEsquema(contrato)

    if (!perfil.huellaDestino) {
      const calibrado: PerfilMapeo = {
        ...perfil,
        esquemaDestino: contrato,
        huellaDestino: huella,
        actualizado: this.deps.reloj().toISOString(),
      }
      const validacion = validarPerfil(calibrado)
      if (!validacion.valido) {
        throw new PerfilNoVigente(
          'El perfil de salida no calza con el contrato del ERP',
          validacion.errores,
        )
      }
      await this.deps.perfiles.guardar(calibrado)
      return calibrado
    }
    if (huella === perfil.huellaDestino) return perfil

    const cambios = compararEsquemas(perfil.esquemaDestino, contrato)
    const usados = new Set(perfil.relaciones.map((r) => r.destino))
    const errores: ErrorMapeo[] = [
      ...cambios.eliminados
        .filter((c) => usados.has(c))
        .map((campo) => ({ campo, mensaje: 'El ERP ya no tiene este campo' })),
      ...cambios.cambiados
        .filter((c) => usados.has(c.ruta) && esCambioRelevante(c))
        .map((c) => ({
          campo: c.ruta,
          mensaje: `El ERP cambió el tipo: ${c.antes.tipo} → ${c.despues.tipo}`,
        })),
      ...contrato.campos
        .filter((c) => cambios.agregados.includes(c.ruta) && c.obligatorio && !usados.has(c.ruta))
        .map((c) => ({ campo: c.ruta, mensaje: 'Nuevo campo obligatorio del ERP sin relación' })),
    ]
    if (errores.length > 0) {
      throw new PerfilNoVigente(
        'El contrato del ERP cambió en campos que usa el perfil: revise el mapeo antes de enviar',
        errores,
      )
    }
    return { ...perfil, esquemaDestino: contrato }
  }
}

class PerfilNoVigente extends Error {
  constructor(
    mensaje: string,
    readonly errores: ErrorMapeo[],
  ) {
    super(mensaje)
  }
}

/** Intenta leer la lista de errores por campo que devuelva el ERP (formato libre). */
function erroresDelErp(cuerpo: unknown): ErrorMapeo[] {
  const lista =
    (cuerpo as { errores?: unknown; errors?: unknown } | undefined)?.errores ??
    (cuerpo as { errors?: unknown } | undefined)?.errors
  if (!Array.isArray(lista)) return []
  return lista.slice(0, 50).map((e) => ({
    campo: String(
      (e as { campo?: unknown; field?: unknown }).campo ?? (e as { field?: unknown }).field ?? '',
    ),
    mensaje: String(
      (e as { mensaje?: unknown; message?: unknown }).mensaje ??
        (e as { message?: unknown }).message ??
        '',
    ),
  }))
}
