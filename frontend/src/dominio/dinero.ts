/**
 * Los montos se manejan internamente en céntimos (enteros) para evitar errores de
 * coma flotante. Solo se convierten a soles al mostrar o exportar.
 */
export type Centimos = number

/**
 * Convierte soles (p. ej. 1.25) a céntimos enteros (125), redondeando al céntimo
 * (medio céntimo se redondea alejándose de cero: 1.005 → 101, -1.005 → -101).
 *
 * No se usa `soles * 100` porque en coma flotante 1.005 * 100 = 100.4999…; se desplaza
 * la coma en la notación decimal del número (`"1.005e2"` = 100.5 exacto).
 */
export function aCentimos(soles: number): Centimos {
  if (!Number.isFinite(soles)) {
    throw new RangeError(`Monto inválido: ${soles}`)
  }
  const absoluto = Math.abs(soles)
  let desplazado = Number(`${absoluto}e2`)
  if (Number.isNaN(desplazado)) {
    // El número ya venía en notación exponencial (muy grande o muy pequeño).
    desplazado = absoluto * 100
  }
  const centimos = Math.round(desplazado)
  return soles < 0 && centimos !== 0 ? -centimos : centimos
}

/** Convierte céntimos a soles como número (125 → 1.25). */
export function aSoles(centimos: Centimos): number {
  return centimos / 100
}

const formato = new Intl.NumberFormat('es-PE', {
  style: 'currency',
  currency: 'PEN',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

/** Formatea céntimos como soles para mostrar en pantalla (12550 → "S/ 125.50"). */
export function formatearSoles(centimos: Centimos): string {
  return formato.format(aSoles(centimos))
}
