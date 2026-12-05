/**
 * Generador pseudoaleatorio con semilla (mulberry32): la misma semilla produce siempre los
 * mismos datos, así la demo y las pruebas son reproducibles.
 */
export interface Aleatorio {
  /** Número en [0, 1). */
  siguiente(): number
  /** Entero en [min, max], ambos incluidos. */
  entero(min: number, max: number): number
  elegir<T>(opciones: readonly T[]): T
  probabilidad(p: number): boolean
}

export function crearAleatorio(semilla: number): Aleatorio {
  let estado = semilla >>> 0
  const siguiente = () => {
    estado = (estado + 0x6d2b79f5) >>> 0
    let t = estado
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  return {
    siguiente,
    entero: (min, max) => min + Math.floor(siguiente() * (max - min + 1)),
    elegir: (opciones) => {
      if (opciones.length === 0) throw new Error('No hay opciones para elegir')
      return opciones[Math.floor(siguiente() * opciones.length)] as (typeof opciones)[number]
    },
    probabilidad: (p) => siguiente() < p,
  }
}
