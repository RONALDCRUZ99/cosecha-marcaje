/**
 * Conciliación del parte diario del encargado (jabas estimadas por lote) contra las jabas
 * realmente escaneadas.
 */
import type { Fecha, Id, Jaba, ParteDiario } from './tipos'

export type EstadoConciliacion = 'ok' | 'revisar' | 'sin-parte'

export interface FilaConciliacion {
  fecha: Fecha
  loteId: Id
  jabasEstimadas: number | null
  jabasMarcadas: number
  /** Diferencia porcentual respecto a lo estimado; `null` si no hay base para calcularla. */
  diferenciaPorcentaje: number | null
  estado: EstadoConciliacion
}

/**
 * `tolerancia` en porcentaje (5 = ±5 %). Se compara con enteros para evitar errores de coma
 * flotante: |marcadas − estimadas| × 100 ≤ tolerancia × estimadas.
 */
export function conciliarLote(
  jabasEstimadas: number | null,
  jabasMarcadas: number,
  tolerancia: number,
): Pick<FilaConciliacion, 'diferenciaPorcentaje' | 'estado'> {
  if (tolerancia < 0) throw new RangeError(`Tolerancia inválida: ${tolerancia}`)
  if (jabasEstimadas === null) return { diferenciaPorcentaje: null, estado: 'sin-parte' }
  if (jabasEstimadas === 0) {
    return { diferenciaPorcentaje: null, estado: jabasMarcadas === 0 ? 'ok' : 'revisar' }
  }
  const diferencia = jabasMarcadas - jabasEstimadas
  const dentro = Math.abs(diferencia) * 100 <= tolerancia * jabasEstimadas
  return {
    diferenciaPorcentaje: Math.round((diferencia / jabasEstimadas) * 1000) / 10,
    estado: dentro ? 'ok' : 'revisar',
  }
}

/**
 * Una fila por cada (fecha, lote) que tenga parte diario o jabas marcadas. Las jabas
 * anuladas no cuentan. Si hay varios partes para el mismo lote y día, se suman.
 */
export function conciliar(
  partes: ParteDiario[],
  jabas: Jaba[],
  tolerancia: number,
): FilaConciliacion[] {
  const clave = (fecha: Fecha, loteId: Id) => `${fecha}|${loteId}`
  const filas = new Map<
    string,
    { fecha: Fecha; loteId: Id; estimadas: number | null; marcadas: number }
  >()

  const obtener = (fecha: Fecha, loteId: Id) => {
    const k = clave(fecha, loteId)
    let fila = filas.get(k)
    if (!fila) {
      fila = { fecha, loteId, estimadas: null, marcadas: 0 }
      filas.set(k, fila)
    }
    return fila
  }

  for (const parte of partes) {
    const fila = obtener(parte.fecha, parte.loteId)
    fila.estimadas = (fila.estimadas ?? 0) + parte.jabasEstimadas
  }
  for (const jaba of jabas) {
    if (!jaba.anulada) obtener(jaba.fecha, jaba.loteId).marcadas++
  }

  return [...filas.values()]
    .map((f) => ({
      fecha: f.fecha,
      loteId: f.loteId,
      jabasEstimadas: f.estimadas,
      jabasMarcadas: f.marcadas,
      ...conciliarLote(f.estimadas, f.marcadas, tolerancia),
    }))
    .sort((a, b) => a.fecha.localeCompare(b.fecha) || a.loteId.localeCompare(b.loteId))
}
