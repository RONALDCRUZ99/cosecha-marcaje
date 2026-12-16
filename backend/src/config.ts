export interface Config {
  puerto: number
  secretoToken: string
  dirDatos: string
  /**
   * Carpeta con la web compilada (`frontend/dist`). Si se indica, este mismo servidor la sirve
   * y todo queda en una sola dirección (sin CORS ni URL aparte para la API).
   */
  dirWeb: string | null
  semillaDatos: number
  /** Horas de validez de un token de sesión. */
  horasSesion: number
  produccion: boolean
  externos: ConfigExternos
}

/** Parámetros de las APIs externas SIMULADAS (planilla y ERP). */
export interface ConfigExternos {
  /** URL base de la API de planilla que consume nuestro backend (por defecto, la simulada). */
  planillaUrl: string
  /** URL base de la API del ERP a la que se envían los partes (por defecto, la simulada). */
  erpUrl: string
  planillaApiKey: string
  erpApiKey: string
  /** Latencia simulada de cada respuesta, en milisegundos. */
  latenciaMinMs: number
  latenciaMaxMs: number
  /** Probabilidad (0 a 1) de que una llamada falle con 503, para demostrar reintentos. */
  probabilidadError: number
}

const SECRETO_DESARROLLO = 'solo-para-desarrollo-local-no-usar-en-produccion'

export function leerConfig(env: Record<string, string | undefined> = process.env): Config {
  const produccion = env.NODE_ENV === 'production'
  const secretoToken = env.SECRETO_TOKEN?.trim() || ''
  if (produccion && secretoToken.length < 32) {
    throw new Error('SECRETO_TOKEN es obligatorio en producción (mínimo 32 caracteres).')
  }
  // PORT es la variable que fijan los proveedores (Render, Railway, Fly…); PUERTO, la nuestra.
  const puerto = entero(env.PUERTO ?? env.PORT, 8787)
  return {
    puerto,
    secretoToken: secretoToken || SECRETO_DESARROLLO,
    dirDatos: env.DIR_DATOS?.trim() || './datos-trabajo',
    dirWeb: env.DIR_WEB?.trim() || null,
    semillaDatos: entero(env.SEMILLA_DATOS, 2026),
    horasSesion: entero(env.HORAS_SESION, 12),
    produccion,
    externos: {
      planillaUrl: env.PLANILLA_URL?.trim() || `http://localhost:${puerto}/externo/planilla/v1`,
      planillaApiKey: env.PLANILLA_API_KEY?.trim() || 'demo-planilla-clave',
      erpUrl: env.ERP_URL?.trim() || `http://localhost:${puerto}/externo/erp/v1`,
      erpApiKey: env.ERP_API_KEY?.trim() || 'demo-erp-clave',
      latenciaMinMs: entero(env.LATENCIA_MIN_MS, 300),
      latenciaMaxMs: entero(env.LATENCIA_MAX_MS, 800),
      probabilidadError: decimal(env.PROBABILIDAD_ERROR, 0.05, 0, 1),
    },
  }
}

function entero(valor: string | undefined, porDefecto: number): number {
  if (valor === undefined || valor.trim() === '') return porDefecto
  const n = Number(valor)
  if (!Number.isInteger(n)) throw new Error(`Se esperaba un número entero y llegó "${valor}"`)
  return n
}

function decimal(valor: string | undefined, porDefecto: number, min: number, max: number): number {
  if (valor === undefined || valor.trim() === '') return porDefecto
  const n = Number(valor)
  if (!Number.isFinite(n) || n < min || n > max) {
    throw new Error(`Se esperaba un número entre ${min} y ${max} y llegó "${valor}"`)
  }
  return n
}
