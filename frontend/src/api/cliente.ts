/**
 * Cliente HTTP del backend de PickLog. En desarrollo, Vite reenvía `/api` al backend; en el APK
 * la URL base se configura con `VITE_API_URL`.
 */
const BASE = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/+$/, '') ?? ''

export class ErrorApi extends Error {
  constructor(
    mensaje: string,
    /** Código HTTP; 0 cuando no hubo respuesta (sin conexión). */
    readonly estado: number,
    /** Errores por campo que devuelva el servidor (p. ej. 422 de validación). */
    readonly errores: { campo: string; mensaje: string }[] = [],
  ) {
    super(mensaje)
    this.name = 'ErrorApi'
  }
}

interface Opciones {
  metodo?: 'GET' | 'POST' | 'PUT' | 'DELETE'
  cuerpo?: unknown
  token?: string | null
}

export async function api<T>(
  ruta: string,
  { metodo = 'GET', cuerpo, token }: Opciones = {},
): Promise<T> {
  let respuesta: Response
  try {
    respuesta = await fetch(`${BASE}${ruta}`, {
      method: metodo,
      headers: {
        Accept: 'application/json',
        ...(cuerpo !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      ...(cuerpo !== undefined ? { body: JSON.stringify(cuerpo) } : {}),
    })
  } catch {
    throw new ErrorApi('No hay conexión con el servidor. Revise la señal e intente otra vez.', 0)
  }
  const datos = (await respuesta.json().catch(() => null)) as {
    error?: string
    errores?: { campo: string; mensaje: string }[]
  } | null
  if (!respuesta.ok) {
    throw new ErrorApi(
      datos?.error ?? `El servidor respondió ${respuesta.status}`,
      respuesta.status,
      Array.isArray(datos?.errores) ? datos.errores : [],
    )
  }
  return datos as T
}
