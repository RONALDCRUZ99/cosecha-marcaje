/**
 * Simulador de escáner para la DEMOSTRACIÓN: entrega, en orden, lo que leería un lector real
 * en una cuadrilla. Sirve para probar la app sin fotochecks ni etiquetas impresas (las hay
 * para imprimir en «Fotochecks y etiquetas»). Los trabajadores son los reales de la planilla
 * sintética; los SKU se generan nuevos en cada jornada para no chocar con los ya enviados.
 */
import type { Trabajador } from '@compartido/tipos'

/** Base de SKU distinta por día y equipo, en el rango de las etiquetas de prueba (J-5xxxxx). */
export function baseSkuDemo(semilla: string, fecha: string): number {
  let h = 2166136261
  for (const c of `${semilla}|${fecha}`) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0
  return 500000 + (h % 4000) * 100
}

/**
 * Lo que «leería» el escáner, en orden: fotocheck → jabas (con una lectura doble del mismo
 * SKU, el otro lado de la jaba) → otro fotocheck → jabas, una jaba que ya es de otro
 * trabajador, un fotocheck de alguien que no está activo, y vuelta al primero.
 */
export function guionDeLecturas(trabajadores: Trabajador[], base = 900000): string[] {
  const activos = trabajadores.filter((t) => t.estado === 'activo')
  const inactivo = trabajadores.find((t) => t.estado !== 'activo')
  const [a, b] = activos
  if (!a || !b) return []
  const sku = (n: number) => `J-${String(base + n).padStart(6, '0')}`
  return [
    a.identificador,
    sku(1),
    sku(2),
    sku(2), // el otro lado de la misma jaba
    sku(3),
    b.identificador,
    sku(4),
    sku(1), // ya es del trabajador anterior
    sku(5),
    ...(inactivo ? [inactivo.identificador] : []),
    a.identificador,
    sku(6),
  ]
}

export { iniciales, nombreLegible } from '@/utilidades/nombres'
