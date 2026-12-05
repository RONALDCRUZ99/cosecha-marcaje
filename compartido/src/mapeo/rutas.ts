/**
 * Lectura y escritura de valores por ruta (`a.b.c`). Las rutas con `[]` se resuelven en
 * `aplicar.ts`; aquí solo se manejan segmentos de objeto.
 */

const PROHIBIDOS = new Set(['__proto__', 'prototype', 'constructor'])

function segmentos(ruta: string): string[] {
  if (ruta === '') return []
  const partes = ruta.split('.')
  for (const p of partes) {
    if (p === '' || PROHIBIDOS.has(p)) throw new Error(`Ruta inválida: "${ruta}"`)
  }
  return partes
}

export function leerRuta(objeto: unknown, ruta: string): unknown {
  let actual: unknown = objeto
  for (const s of segmentos(ruta)) {
    if (typeof actual !== 'object' || actual === null || Array.isArray(actual)) return undefined
    if (!Object.hasOwn(actual, s)) return undefined
    actual = (actual as Record<string, unknown>)[s]
  }
  return actual
}

export function escribirRuta(objeto: Record<string, unknown>, ruta: string, valor: unknown): void {
  const partes = segmentos(ruta)
  if (partes.length === 0) throw new Error('No se puede escribir en la ruta vacía')
  let actual = objeto
  for (const s of partes.slice(0, -1)) {
    const siguiente = actual[s]
    if (typeof siguiente !== 'object' || siguiente === null || Array.isArray(siguiente)) {
      actual[s] = {}
    }
    actual = actual[s] as Record<string, unknown>
  }
  actual[partes.at(-1) as string] = valor
}

/** Divide `Detalle[].Campo` en `{ lista: 'Detalle', resto: 'Campo' }`. */
export function dividirLista(ruta: string): { lista: string; resto: string } | undefined {
  const i = ruta.indexOf('[]')
  if (i === -1) return undefined
  const lista = ruta.slice(0, i)
  const despues = ruta.slice(i + 2)
  if (despues.includes('[]')) throw new Error(`Solo se admite un nivel de listas: "${ruta}"`)
  if (despues !== '' && !despues.startsWith('.')) throw new Error(`Ruta inválida: "${ruta}"`)
  return { lista, resto: despues.slice(1) }
}
