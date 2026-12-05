/**
 * Cliente HTTP genérico para consumir APIs externas según una conexión CONFIGURABLE:
 * autenticación, paginación, ruta de los datos en la respuesta, tiempo máximo y reintentos.
 * Nada de esto está escrito para una API en particular.
 */
import { leerRuta } from '@compartido/mapeo/rutas'

export type Autenticacion =
  | { tipo: 'ninguna' }
  | { tipo: 'apiKey'; cabecera: string; valor: string }
  | { tipo: 'bearer'; token: string }
  | { tipo: 'basica'; usuario: string; clave: string }

export interface Paginacion {
  parametroPagina: string
  parametroTamanio: string
  tamanio: number
  /** Ruta en la respuesta donde viene el total de páginas (p. ej. `Paginacion.TotalPaginas`). */
  rutaTotalPaginas: string
}

export interface ConexionApi {
  urlBase: string
  autenticacion: Autenticacion
  /** Ruta en la respuesta donde vienen los registros (p. ej. `Datos`; vacía = la raíz). */
  rutaDatos: string
  paginacion: Paginacion
  tiempoMaxMs: number
  reintentos: number
}

export interface DependenciasHttp {
  fetch: typeof fetch
  esperar: (ms: number) => Promise<void>
}

export class ErrorIntegracion extends Error {
  constructor(
    mensaje: string,
    readonly estadoHttp?: number,
    /** Segundos que la API pidió esperar antes de reintentar (cabecera Retry-After). */
    readonly reintentarEnSeg?: number,
    /** Cuerpo JSON de la respuesta de error, si lo hubo (p. ej. la lista de campos que fallan). */
    readonly cuerpo?: unknown,
  ) {
    super(mensaje)
    this.name = 'ErrorIntegracion'
  }

  /** Llamadas HTTP hechas hasta el error (incluidos los reintentos). */
  intentos?: number
}

export interface ResultadoDescarga {
  registros: unknown[]
  paginas: number
  /** Llamadas HTTP hechas, incluidos los reintentos. */
  intentos: number
}

const MAXIMO_PAGINAS = 1000
const ESPERA_BASE_MS = 400
const ESPERA_MAXIMA_MS = 5000

export function cabecerasDeAutenticacion(auth: Autenticacion): Record<string, string> {
  switch (auth.tipo) {
    case 'ninguna':
      return {}
    case 'apiKey':
      return { [auth.cabecera]: auth.valor }
    case 'bearer':
      return { Authorization: `Bearer ${auth.token}` }
    case 'basica':
      return {
        Authorization: `Basic ${Buffer.from(`${auth.usuario}:${auth.clave}`).toString('base64')}`,
      }
  }
}

/**
 * Descarga todos los registros de un recurso. Si `paginado`, recorre las páginas hasta el
 * total que informa la API. Reintenta ante caídas (5xx, 429, red) con espera creciente y
 * respetando `Retry-After`.
 */
export async function descargarRegistros(
  conexion: ConexionApi,
  recurso: string,
  opciones: { paginado: boolean; soloPrimeraPagina?: boolean },
  deps: DependenciasHttp,
): Promise<ResultadoDescarga> {
  const registros: unknown[] = []
  let intentos = 0
  let pagina = 1
  let totalPaginas = 1

  do {
    const url = new URL(unirUrl(conexion.urlBase, recurso))
    if (opciones.paginado) {
      url.searchParams.set(conexion.paginacion.parametroPagina, String(pagina))
      url.searchParams.set(
        conexion.paginacion.parametroTamanio,
        String(conexion.paginacion.tamanio),
      )
    }
    const { cuerpo, llamadas } = await pedirConReintentos(url.toString(), conexion, deps)
    intentos += llamadas

    const datos = conexion.rutaDatos ? leerRuta(cuerpo, conexion.rutaDatos) : cuerpo
    if (!Array.isArray(datos)) {
      throw new ErrorIntegracion(
        `La respuesta no trae una lista en "${conexion.rutaDatos || '(raíz)'}"`,
      )
    }
    registros.push(...datos)

    if (opciones.paginado) {
      const total = Number(leerRuta(cuerpo, conexion.paginacion.rutaTotalPaginas))
      if (!Number.isInteger(total) || total < 0) {
        throw new ErrorIntegracion(
          `La respuesta no trae el total de páginas en "${conexion.paginacion.rutaTotalPaginas}"`,
        )
      }
      totalPaginas = Math.min(total, MAXIMO_PAGINAS)
    }
    pagina++
  } while (opciones.paginado && !opciones.soloPrimeraPagina && pagina <= totalPaginas)

  return { registros, paginas: pagina - 1, intentos }
}

/** Petición distinta de un GET simple (p. ej. el envío al ERP). */
export interface Peticion {
  metodo: 'GET' | 'POST' | 'PUT'
  cuerpo?: unknown
  cabeceras?: Record<string, string>
}

/**
 * Envía JSON a la API (p. ej. un parte al ERP) con los mismos reintentos que la descarga.
 * Reintentar un POST es seguro solo si la API es idempotente: por eso el llamador debe enviar
 * una cabecera de idempotencia estable.
 */
export async function enviarJson(
  conexion: Pick<ConexionApi, 'urlBase' | 'autenticacion' | 'tiempoMaxMs' | 'reintentos'>,
  ruta: string,
  cuerpo: unknown,
  cabeceras: Record<string, string>,
  deps: DependenciasHttp,
): Promise<{ cuerpo: unknown; estadoHttp: number; intentos: number }> {
  const r = await pedirConReintentos(unirUrl(conexion.urlBase, ruta), conexion, deps, {
    metodo: 'POST',
    cuerpo,
    cabeceras,
  })
  return { cuerpo: r.cuerpo, estadoHttp: r.estadoHttp, intentos: r.llamadas }
}

/** GET de un documento JSON (p. ej. el esquema que publica una API). */
export async function obtenerJson(
  conexion: Pick<ConexionApi, 'urlBase' | 'autenticacion' | 'tiempoMaxMs' | 'reintentos'>,
  ruta: string,
  deps: DependenciasHttp,
): Promise<unknown> {
  return (await pedirConReintentos(unirUrl(conexion.urlBase, ruta), conexion, deps)).cuerpo
}

type ConexionMinima = Pick<ConexionApi, 'autenticacion' | 'tiempoMaxMs' | 'reintentos'>

async function pedirConReintentos(
  url: string,
  conexion: ConexionMinima,
  deps: DependenciasHttp,
  peticion: Peticion = { metodo: 'GET' },
): Promise<{ cuerpo: unknown; estadoHttp: number; llamadas: number }> {
  let ultimoError: ErrorIntegracion | undefined
  for (let intento = 0; intento <= conexion.reintentos; intento++) {
    if (intento > 0) {
      const sugerida = ultimoError?.reintentarEnSeg
      const espera = Math.min(
        sugerida !== undefined ? sugerida * 1000 : ESPERA_BASE_MS * 2 ** (intento - 1),
        ESPERA_MAXIMA_MS,
      )
      await deps.esperar(espera)
    }
    try {
      const r = await pedir(url, conexion, deps, peticion)
      return { ...r, llamadas: intento + 1 }
    } catch (error) {
      if (!(error instanceof ErrorIntegracion)) throw error
      ultimoError = error
      error.intentos = intento + 1
      if (!esReintentable(error)) throw error
    }
  }
  const agotado = new ErrorIntegracion(
    `Sin respuesta después de ${conexion.reintentos + 1} intentos: ${ultimoError?.message}`,
    ultimoError?.estadoHttp,
    undefined,
    ultimoError?.cuerpo,
  )
  agotado.intentos = conexion.reintentos + 1
  throw agotado
}

/** Caídas de red, 429 y 5xx se reintentan; los errores del cliente (4xx) no. */
export function esReintentable(error: ErrorIntegracion): boolean {
  return error.estadoHttp === undefined || error.estadoHttp === 429 || error.estadoHttp >= 500
}

async function pedir(
  url: string,
  conexion: ConexionMinima,
  deps: DependenciasHttp,
  peticion: Peticion,
): Promise<{ cuerpo: unknown; estadoHttp: number }> {
  const control = new AbortController()
  const reloj = setTimeout(() => control.abort(), conexion.tiempoMaxMs)
  let respuesta: Response
  try {
    respuesta = await deps.fetch(url, {
      method: peticion.metodo,
      headers: {
        Accept: 'application/json',
        ...(peticion.cuerpo !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...cabecerasDeAutenticacion(conexion.autenticacion),
        ...peticion.cabeceras,
      },
      ...(peticion.cuerpo !== undefined ? { body: JSON.stringify(peticion.cuerpo) } : {}),
      signal: control.signal,
    })
  } catch (error) {
    const motivo = control.signal.aborted
      ? `no respondió en ${conexion.tiempoMaxMs} ms`
      : (error as Error).message
    throw new ErrorIntegracion(`Error de red al consultar ${url}: ${motivo}`)
  } finally {
    clearTimeout(reloj)
  }

  if (!respuesta.ok) {
    const retryAfter = respuesta.headers.get('Retry-After')
    const detalle = await respuesta.text().catch(() => '')
    let cuerpo: unknown
    try {
      cuerpo = detalle ? JSON.parse(detalle) : undefined
    } catch {
      cuerpo = undefined
    }
    throw new ErrorIntegracion(
      `La API respondió ${respuesta.status}${detalle ? `: ${detalle.slice(0, 200)}` : ''}`,
      respuesta.status,
      retryAfter && /^\d+$/.test(retryAfter) ? Number(retryAfter) : undefined,
      cuerpo,
    )
  }
  try {
    return { cuerpo: await respuesta.json(), estadoHttp: respuesta.status }
  } catch {
    throw new ErrorIntegracion('La API no devolvió JSON válido', respuesta.status)
  }
}

function unirUrl(base: string, recurso: string): string {
  return `${base.replace(/\/+$/, '')}/${recurso.replace(/^\/+/, '')}`
}

/** Oculta secretos para mostrarlos en pantalla: `demo-planilla-clave` → `••••lave`. */
export function enmascarar(secreto: string): string {
  return secreto.length <= 4 ? '••••' : `••••${secreto.slice(-4)}`
}
