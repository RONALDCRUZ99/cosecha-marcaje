/**
 * Utilidades para que las APIs externas simuladas se comporten como servicios reales de
 * otra empresa: latencia, caídas ocasionales y su propia autenticación y formato de error.
 */
import type { Context, MiddlewareHandler } from 'hono'
import type { ConfigExternos } from '../config'

export interface Simulacion {
  /** Número en [0, 1); se inyecta para que las pruebas sean deterministas. */
  azar: () => number
  esperar: (ms: number) => Promise<void>
}

export const simulacionReal: Simulacion = {
  azar: Math.random,
  esperar: (ms) => new Promise((resolver) => setTimeout(resolver, ms)),
}

/** Formato de error de los sistemas externos (distinto del nuestro, a propósito). */
export function errorExterno(
  c: Context,
  estado: 400 | 401 | 404 | 409 | 422 | 503,
  codigo: string,
  mensaje: string,
  extra: Record<string, unknown> = {},
) {
  return c.json({ codigo, mensaje, ...extra }, estado)
}

/**
 * Agrega latencia y, a veces, una caída temporal (503). La cabecera `X-Simular-Error: 503`
 * fuerza la caída, útil para mostrar los reintentos en la demo.
 */
export function simularRed(config: ConfigExternos, simulacion: Simulacion): MiddlewareHandler {
  return async (c, next) => {
    const { latenciaMinMs: min, latenciaMaxMs: max } = config
    const latencia = min + Math.floor(simulacion.azar() * (Math.max(max, min) - min + 1))
    if (latencia > 0) await simulacion.esperar(latencia)

    const forzada = c.req.header('X-Simular-Error') === '503'
    if (forzada || simulacion.azar() < config.probabilidadError) {
      c.header('Retry-After', '2')
      return errorExterno(c, 503, 'SERVICIO_NO_DISPONIBLE', 'Servicio no disponible temporalmente')
    }
    await next()
  }
}

/** Exige una clave fija en una cabecera (cada sistema externo usa la suya). */
export function requiereClave(
  leer: (c: Context) => string | undefined,
  clave: string,
): MiddlewareHandler {
  return async (c, next) => {
    if (leer(c) !== clave) {
      return errorExterno(c, 401, 'NO_AUTORIZADO', 'Credencial inválida o ausente')
    }
    await next()
  }
}
