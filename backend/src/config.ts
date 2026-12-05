export interface Config {
  puerto: number
  secretoToken: string
  dirDatos: string
  semillaDatos: number
  /** Horas de validez de un token de sesión. */
  horasSesion: number
  produccion: boolean
}

const SECRETO_DESARROLLO = 'solo-para-desarrollo-local-no-usar-en-produccion'

export function leerConfig(env: Record<string, string | undefined> = process.env): Config {
  const produccion = env.NODE_ENV === 'production'
  const secretoToken = env.SECRETO_TOKEN?.trim() || ''
  if (produccion && secretoToken.length < 32) {
    throw new Error('SECRETO_TOKEN es obligatorio en producción (mínimo 32 caracteres).')
  }
  return {
    puerto: entero(env.PUERTO, 8787),
    secretoToken: secretoToken || SECRETO_DESARROLLO,
    dirDatos: env.DIR_DATOS?.trim() || './datos-trabajo',
    semillaDatos: entero(env.SEMILLA_DATOS, 2026),
    horasSesion: entero(env.HORAS_SESION, 12),
    produccion,
  }
}

function entero(valor: string | undefined, porDefecto: number): number {
  if (valor === undefined || valor.trim() === '') return porDefecto
  const n = Number(valor)
  if (!Number.isInteger(n)) throw new Error(`Se esperaba un número entero y llegó "${valor}"`)
  return n
}
