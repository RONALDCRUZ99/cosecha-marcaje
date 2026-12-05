const PATRON_HORA = /^([01]\d|2[0-3]):([0-5]\d)$/

/** Convierte `HH:MM` (24 h) a minutos desde la medianoche. */
export function aMinutosDelDia(hora: string): number {
  const coincidencia = PATRON_HORA.exec(hora)
  if (!coincidencia) {
    throw new RangeError(`Hora inválida: "${hora}" (se espera HH:MM de 00:00 a 23:59)`)
  }
  return Number(coincidencia[1]) * 60 + Number(coincidencia[2])
}

/**
 * Minutos trabajados entre el ingreso y la salida. Si la salida es menor que el ingreso se
 * entiende que cruzó la medianoche (turno de noche).
 */
export function minutosTrabajados(ingreso: string, salida: string): number {
  const inicio = aMinutosDelDia(ingreso)
  const fin = aMinutosDelDia(salida)
  return fin >= inicio ? fin - inicio : fin + 24 * 60 - inicio
}

/** Formatea minutos como `H:MM` (450 → "7:30"). */
export function formatearDuracion(minutos: number): string {
  const horas = Math.floor(minutos / 60)
  const resto = minutos % 60
  return `${horas}:${String(resto).padStart(2, '0')}`
}
