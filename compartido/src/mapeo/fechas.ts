import type { FormatoFecha } from './tipos'

const PATRONES: Record<FormatoFecha, RegExp> = {
  'AAAA-MM-DD': /^(\d{4})-(\d{2})-(\d{2})$/,
  'DD/MM/AAAA': /^(\d{2})\/(\d{2})\/(\d{4})$/,
  'MM/DD/AAAA': /^(\d{2})\/(\d{2})\/(\d{4})$/,
  AAAAMMDD: /^(\d{4})(\d{2})(\d{2})$/,
}

interface Partes {
  anio: number
  mes: number
  dia: number
}

/** Interpreta una fecha en el formato dado; `undefined` si no calza o no existe (30/02). */
export function leerFecha(texto: string, formato: FormatoFecha): Partes | undefined {
  const m = PATRONES[formato].exec(texto)
  if (!m) return undefined
  const [a, b, c] = [Number(m[1]), Number(m[2]), Number(m[3])]
  const partes: Partes =
    formato === 'DD/MM/AAAA'
      ? { dia: a, mes: b, anio: c }
      : formato === 'MM/DD/AAAA'
        ? { mes: a, dia: b, anio: c }
        : { anio: a, mes: b, dia: c }
  const d = new Date(Date.UTC(partes.anio, partes.mes - 1, partes.dia))
  const existe =
    d.getUTCFullYear() === partes.anio &&
    d.getUTCMonth() === partes.mes - 1 &&
    d.getUTCDate() === partes.dia
  return existe ? partes : undefined
}

export function escribirFecha({ anio, mes, dia }: Partes, formato: FormatoFecha): string {
  const A = String(anio).padStart(4, '0')
  const M = String(mes).padStart(2, '0')
  const D = String(dia).padStart(2, '0')
  switch (formato) {
    case 'AAAA-MM-DD':
      return `${A}-${M}-${D}`
    case 'DD/MM/AAAA':
      return `${D}/${M}/${A}`
    case 'MM/DD/AAAA':
      return `${M}/${D}/${A}`
    case 'AAAAMMDD':
      return `${A}${M}${D}`
  }
}

export function esFechaValida(texto: unknown, formato: FormatoFecha): boolean {
  return typeof texto === 'string' && leerFecha(texto, formato) !== undefined
}
