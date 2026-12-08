/** Formatos de pantalla (español de Perú). Los cálculos siempre van en céntimos y minutos. */
import { formatearSoles } from '@compartido/dinero'

const entero = new Intl.NumberFormat('es-PE')
const kilos = new Intl.NumberFormat('es-PE', { maximumFractionDigits: 1 })

export const soles = (centimos: number) => formatearSoles(centimos)
export const numero = (n: number) => entero.format(n)
export const kg = (n: number) => `${kilos.format(n)} kg`

/** `2026-12-05` → `05/12/2026` */
export function fecha(iso: string): string {
  const [a, m, d] = iso.slice(0, 10).split('-')
  return `${d}/${m}/${a}`
}

/** `2026-12-05` → `vie 05/12` */
export function fechaCorta(iso: string): string {
  const dia = new Date(`${iso.slice(0, 10)}T12:00:00`).toLocaleDateString('es-PE', {
    weekday: 'short',
  })
  return `${dia.replace('.', '')} ${fecha(iso).slice(0, 5)}`
}

/** Fecha y hora ISO → `05/12/2026 08:42` en hora local. */
export function fechaHora(iso: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  const dos = (n: number) => String(n).padStart(2, '0')
  // Fecha y hora LOCALES las dos (antes la fecha salía en UTC: de noche mostraba el día siguiente).
  return `${dos(d.getDate())}/${dos(d.getMonth() + 1)}/${d.getFullYear()} ${dos(d.getHours())}:${dos(d.getMinutes())}`
}

/** 450 → `7:30 h` */
export function horas(minutos: number): string {
  return `${Math.floor(minutos / 60)}:${String(minutos % 60).padStart(2, '0')} h`
}

/** Siempre un decimal («+1.0 %», «-5.8 %») para que la columna quede alineada. */
export const porcentaje = (n: number | null) =>
  n === null
    ? '—'
    : `${n > 0 ? '+' : ''}${n.toLocaleString('es-PE', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} %`
