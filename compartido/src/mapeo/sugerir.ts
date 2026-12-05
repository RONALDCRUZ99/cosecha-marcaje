/**
 * Sugerencias automáticas de relaciones: propone qué campo de origen corresponde a cada
 * campo de destino por parecido de nombre (y alias) y por compatibilidad de tipo.
 * Son solo propuestas: el usuario las acepta o descarta en el mapeador.
 */
import { evaluarRelacion } from './transformar'
import type { CampoEsquema, Esquema, Transformacion } from './tipos'

export interface Sugerencia {
  origen: string
  destino: string
  /** 0 a 1. */
  puntaje: number
  transformaciones?: Transformacion[]
}

/** Palabras equivalentes que suelen usar distintos sistemas para lo mismo. */
const SINONIMOS: Record<string, string> = {
  cod: 'codigo',
  codigo: 'codigo',
  code: 'codigo',
  id: 'codigo',
  nro: 'numero',
  num: 'numero',
  numero: 'numero',
  doc: 'documento',
  documento: 'documento',
  dni: 'documento',
  desc: 'nombre',
  descripcion: 'nombre',
  nombres: 'nombre',
  nombre: 'nombre',
  apellidos: 'nombre',
  cant: 'cantidad',
  cantidad: 'cantidad',
  importe: 'monto',
  monto: 'monto',
  fec: 'fecha',
  fecha: 'fecha',
  hrs: 'horas',
  horas: 'horas',
  cc: 'centro costo',
  ceco: 'centro costo',
  trab: 'trabajador',
  trabajador: 'trabajador',
  empleado: 'trabajador',
  personal: 'trabajador',
}

const VACIAS = new Set(['de', 'del', 'la', 'el', 'los', 'las', 'y'])

/** Palabras normalizadas de un nombre de campo (`IdCodigoTrabajador` → codigo, trabajador). */
export function palabras(nombre: string): Set<string> {
  const ultimo = nombre.split('.').at(-1)?.replace('[]', '') ?? nombre
  const crudas = ultimo
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2')
    .replace(/[_\-\s]+/g, ' ')
    .toLowerCase()
    .split(' ')
    .filter((p) => p && !VACIAS.has(p))
  const resultado = new Set<string>()
  for (const p of crudas) {
    const sinonimo = SINONIMOS[p] ?? SINONIMOS[p.replace(/s$/, '')] ?? p
    for (const s of sinonimo.split(' ')) resultado.add(s)
  }
  return resultado
}

function parecido(a: string, b: string): number {
  const A = palabras(a)
  const B = palabras(b)
  if (A.size === 0 || B.size === 0) return 0
  let comunes = 0
  for (const p of A) if (B.has(p)) comunes++
  return comunes / (A.size + B.size - comunes)
}

function normalizado(nombre: string): string {
  return [...palabras(nombre)].sort().join(' ')
}

function puntaje(origen: CampoEsquema, destino: CampoEsquema): number {
  const nombresOrigen = [origen.ruta, ...(origen.alias ?? [])]
  const nombresDestino = [destino.ruta, ...(destino.alias ?? [])]
  let mejor = 0
  for (const a of nombresOrigen) {
    for (const b of nombresDestino) {
      const exacto = normalizado(a) === normalizado(b) && normalizado(a) !== ''
      mejor = Math.max(mejor, exacto ? 1 : parecido(a, b))
    }
  }
  return mejor
}

const UMBRAL = 0.34

/**
 * Propone a lo más un origen por destino y un destino por origen, empezando por las parejas
 * más parecidas. Descarta parejas de tipos incompatibles; sugiere la transformación cuando
 * hace falta (p. ej. formato de fecha).
 */
export function sugerirRelaciones(origen: Esquema, destino: Esquema): Sugerencia[] {
  const candidatos: Sugerencia[] = []
  const hojasOrigen = origen.campos.filter((c) => c.tipo !== 'objeto')
  const hojasDestino = destino.campos.filter((c) => c.tipo !== 'objeto')

  for (const d of hojasDestino) {
    const enListaDestino = d.ruta.includes('[]')
    for (const o of hojasOrigen) {
      if (o.ruta.includes('[]') !== enListaDestino) continue
      if (d.tipo === 'lista' && d.tipoElemento === 'objeto') continue
      const base = puntaje(o, d)
      if (base < UMBRAL) continue
      const evaluacion = evaluarRelacion({ origen: o.ruta, destino: d.ruta }, origen, destino)
      if (evaluacion.estado === 'incompatible' || evaluacion.estado === 'campo-inexistente')
        continue
      const p = evaluacion.estado === 'ok' ? base : base * 0.9
      candidatos.push({
        origen: o.ruta,
        destino: d.ruta,
        puntaje: Math.round(p * 100) / 100,
        ...(evaluacion.sugerencia ? { transformaciones: evaluacion.sugerencia } : {}),
      })
    }
  }

  candidatos.sort((a, b) => b.puntaje - a.puntaje || a.destino.localeCompare(b.destino))
  const usadosOrigen = new Set<string>()
  const usadosDestino = new Set<string>()
  const elegidas: Sugerencia[] = []
  for (const c of candidatos) {
    if (usadosOrigen.has(c.origen) || usadosDestino.has(c.destino)) continue
    usadosOrigen.add(c.origen)
    usadosDestino.add(c.destino)
    elegidas.push(c)
  }
  return elegidas.sort((a, b) => a.destino.localeCompare(b.destino))
}
