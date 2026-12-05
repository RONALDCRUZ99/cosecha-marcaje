/**
 * Esquemas: deducirlos de registros de ejemplo ("cargar la API"), leerlos de un JSON Schema
 * publicado, calcular su huella y comparar dos versiones para detectar cambios.
 */
import type { CampoEsquema, Esquema, FormatoFecha, TipoDato } from './tipos'

// ── Inferencia desde ejemplos ────────────────────────────────────────────────

interface Observacion {
  tipos: Set<TipoDato>
  formatos: Set<FormatoFecha | undefined>
  tiposElemento: Set<TipoDato>
  presente: number
  nulos: number
  ejemplo?: unknown
}

/**
 * Deduce el esquema a partir de registros de ejemplo. Un campo es obligatorio si aparece con
 * valor en todos los registros. Los textos que parecen fechas se marcan como fecha con su
 * formato. `DD/MM/AAAA` se asume para fechas con barras (convención peruana); se puede
 * corregir a `MM/DD/AAAA` en el perfil.
 */
export function inferirEsquema(registros: unknown[]): Esquema {
  const observaciones = new Map<string, Observacion>()
  const objetos = registros.filter(esObjetoPlano)

  const observar = (ruta: string, valor: unknown) => {
    let o = observaciones.get(ruta)
    if (!o) {
      o = { tipos: new Set(), formatos: new Set(), tiposElemento: new Set(), presente: 0, nulos: 0 }
      observaciones.set(ruta, o)
    }
    o.presente++
    if (valor === null) {
      o.nulos++
      return o
    }
    const { tipo, formato } = tipoDeValor(valor)
    o.tipos.add(tipo)
    o.formatos.add(formato)
    if (o.ejemplo === undefined && tipo !== 'objeto' && tipo !== 'lista') o.ejemplo = valor
    return o
  }

  // Conteo de presencia por nivel, para decidir obligatoriedad dentro de listas.
  const totales = new Map<string, number>()
  const contar = (prefijo: string, n: number) =>
    totales.set(prefijo, (totales.get(prefijo) ?? 0) + n)

  const recorrer = (objeto: Record<string, unknown>, prefijo: string) => {
    for (const [clave, valor] of Object.entries(objeto)) {
      const ruta = prefijo ? `${prefijo}.${clave}` : clave
      const o = observar(ruta, valor)
      if (esObjetoPlano(valor)) {
        recorrer(valor, ruta)
      } else if (Array.isArray(valor)) {
        const elementos = valor.filter((v) => v !== null)
        if (elementos.length > 0 && elementos.every(esObjetoPlano)) {
          o.tiposElemento.add('objeto')
          contar(`${ruta}[]`, elementos.length)
          if (!ruta.includes('[]')) {
            for (const e of elementos) recorrer(e as Record<string, unknown>, `${ruta}[]`)
          }
        } else {
          for (const e of elementos) o.tiposElemento.add(tipoDeValor(e).tipo)
        }
      }
    }
  }

  contar('', objetos.length)
  for (const r of objetos) recorrer(r, '')

  const campos: CampoEsquema[] = []
  for (const [ruta, o] of observaciones) {
    const nivel = nivelDe(ruta)
    const total = totales.get(nivel) ?? 0
    const tipo = combinarTipos(o.tipos)
    const campo: CampoEsquema = {
      ruta,
      tipo,
      obligatorio: total > 0 && o.presente === total && o.nulos === 0,
      anulable: o.nulos > 0,
    }
    if (tipo === 'fecha') {
      const formatos = [...o.formatos].filter((f): f is FormatoFecha => f !== undefined)
      if (formatos.length === 1) campo.formato = formatos[0]
      else campo.tipo = 'texto' // formatos mezclados: no es confiable como fecha
    }
    if (tipo === 'lista' && o.tiposElemento.size > 0) {
      campo.tipoElemento = combinarTipos(o.tiposElemento)
    }
    if (o.ejemplo !== undefined) campo.ejemplo = o.ejemplo
    campos.push(campo)
  }
  return { campos: campos.sort((a, b) => a.ruta.localeCompare(b.ruta)) }
}

function nivelDe(ruta: string): string {
  const i = ruta.lastIndexOf('[]')
  return i === -1 ? '' : ruta.slice(0, i + 2)
}

const FECHA_ISO = /^\d{4}-\d{2}-\d{2}$/
const FECHA_BARRAS = /^\d{2}\/\d{2}\/\d{4}$/
const FECHA_HORA_ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})?$/

export function tipoDeValor(valor: unknown): { tipo: TipoDato; formato?: FormatoFecha } {
  if (typeof valor === 'boolean') return { tipo: 'booleano' }
  if (typeof valor === 'number') {
    return { tipo: Number.isInteger(valor) ? 'entero' : 'decimal' }
  }
  if (typeof valor === 'string') {
    if (FECHA_ISO.test(valor)) return { tipo: 'fecha', formato: 'AAAA-MM-DD' }
    if (FECHA_BARRAS.test(valor)) return { tipo: 'fecha', formato: 'DD/MM/AAAA' }
    if (FECHA_HORA_ISO.test(valor)) return { tipo: 'fechaHora' }
    return { tipo: 'texto' }
  }
  if (Array.isArray(valor)) return { tipo: 'lista' }
  if (esObjetoPlano(valor)) return { tipo: 'objeto' }
  return { tipo: 'desconocido' }
}

function combinarTipos(tipos: Set<TipoDato>): TipoDato {
  if (tipos.size === 0) return 'desconocido'
  if (tipos.size === 1) return [...tipos][0] as TipoDato
  if (tipos.size === 2 && tipos.has('entero') && tipos.has('decimal')) return 'decimal'
  return 'desconocido'
}

function esObjetoPlano(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v)
}

// ── Desde JSON Schema (lo que una API dice que espera) ───────────────────────

interface NodoJsonSchema {
  type?: string | string[]
  format?: string
  properties?: Record<string, NodoJsonSchema>
  required?: string[]
  items?: NodoJsonSchema
  multipleOf?: number
  description?: string
  examples?: unknown[]
}

/** Convierte un JSON Schema (draft 2020-12, subconjunto habitual) en nuestro esquema. */
export function esquemaDesdeJsonSchema(raiz: NodoJsonSchema): Esquema {
  const campos: CampoEsquema[] = []

  const visitar = (nodo: NodoJsonSchema, prefijo: string, requeridos: string[]) => {
    for (const [nombre, hijo] of Object.entries(nodo.properties ?? {})) {
      const ruta = prefijo ? `${prefijo}.${nombre}` : nombre
      const tipos = Array.isArray(hijo.type) ? hijo.type : [hijo.type]
      const anulable = tipos.includes('null')
      const principal = tipos.find((t) => t !== 'null')
      const campo: CampoEsquema = {
        ruta,
        tipo: tipoJson(principal, hijo.format),
        obligatorio: requeridos.includes(nombre),
        anulable,
      }
      if (campo.tipo === 'fecha') campo.formato = 'AAAA-MM-DD'
      const decimales = decimalesDe(hijo.multipleOf)
      if (campo.tipo === 'decimal' && decimales !== undefined) campo.decimales = decimales
      if (hijo.description) campo.descripcion = hijo.description
      if (hijo.examples?.length) campo.ejemplo = hijo.examples[0]
      campos.push(campo)

      if (campo.tipo === 'objeto') visitar(hijo, ruta, hijo.required ?? [])
      if (campo.tipo === 'lista' && hijo.items) {
        const items = hijo.items
        const tipoItem = tipoJson(
          Array.isArray(items.type) ? items.type.find((t) => t !== 'null') : items.type,
          items.format,
        )
        campo.tipoElemento = tipoItem
        if (tipoItem === 'objeto' && !ruta.includes('[]')) {
          visitar(items, `${ruta}[]`, items.required ?? [])
        }
      }
    }
  }

  visitar(raiz, '', raiz.required ?? [])
  return { campos }
}

function tipoJson(tipo: string | undefined, formato: string | undefined): TipoDato {
  switch (tipo) {
    case 'string':
      return formato === 'date' ? 'fecha' : formato === 'date-time' ? 'fechaHora' : 'texto'
    case 'integer':
      return 'entero'
    case 'number':
      return 'decimal'
    case 'boolean':
      return 'booleano'
    case 'array':
      return 'lista'
    case 'object':
      return 'objeto'
    default:
      return 'desconocido'
  }
}

function decimalesDe(multiplo: number | undefined): number | undefined {
  if (multiplo === undefined || multiplo <= 0 || multiplo >= 1) return undefined
  const d = Math.round(-Math.log10(multiplo))
  return Math.abs(10 ** -d - multiplo) < 1e-12 ? d : undefined
}

// ── Huella y comparación ─────────────────────────────────────────────────────

/** Huella estable de la FORMA del esquema (rutas, tipos y formatos), no de los ejemplos. */
export function huellaEsquema(esquema: Esquema): string {
  const lineas = esquema.campos
    .map((c) => `${c.ruta}|${c.tipo}|${c.formato ?? ''}|${c.tipoElemento ?? ''}`)
    .sort()
    .join('\n')
  return fnv1a(lineas, 0x811c9dc5) + fnv1a(lineas, 0x01000193)
}

function fnv1a(texto: string, base: number): string {
  let h = base >>> 0
  for (let i = 0; i < texto.length; i++) {
    h ^= texto.charCodeAt(i)
    h = Math.imul(h, 0x01000193) >>> 0
  }
  return h.toString(16).padStart(8, '0')
}

export interface CambioCampo {
  ruta: string
  antes: Pick<CampoEsquema, 'tipo' | 'formato' | 'tipoElemento'>
  despues: Pick<CampoEsquema, 'tipo' | 'formato' | 'tipoElemento'>
}

export interface ComparacionEsquemas {
  iguales: boolean
  agregados: string[]
  eliminados: string[]
  cambiados: CambioCampo[]
}

export function compararEsquemas(anterior: Esquema, actual: Esquema): ComparacionEsquemas {
  const a = new Map(anterior.campos.map((c) => [c.ruta, c]))
  const b = new Map(actual.campos.map((c) => [c.ruta, c]))
  const agregados = [...b.keys()].filter((r) => !a.has(r)).sort()
  const eliminados = [...a.keys()].filter((r) => !b.has(r)).sort()
  const cambiados: CambioCampo[] = []
  for (const [ruta, antes] of a) {
    const despues = b.get(ruta)
    if (!despues) continue
    if (
      antes.tipo !== despues.tipo ||
      antes.formato !== despues.formato ||
      antes.tipoElemento !== despues.tipoElemento
    ) {
      cambiados.push({
        ruta,
        antes: forma(antes),
        despues: forma(despues),
      })
    }
  }
  return {
    iguales: agregados.length === 0 && eliminados.length === 0 && cambiados.length === 0,
    agregados,
    eliminados,
    cambiados,
  }
}

function forma(c: CampoEsquema): CambioCampo['antes'] {
  return {
    tipo: c.tipo,
    ...(c.formato ? { formato: c.formato } : {}),
    ...(c.tipoElemento ? { tipoElemento: c.tipoElemento } : {}),
  }
}

export function buscarCampo(esquema: Esquema, ruta: string): CampoEsquema | undefined {
  return esquema.campos.find((c) => c.ruta === ruta)
}

/**
 * ¿Un cambio de tipo merece revisión? No lo es cuando la muestra simplemente no permite
 * saberlo (campo vacío en todos los registros → `desconocido`) ni el vaivén entero/decimal
 * (hoy todos los valores salieron enteros).
 */
export function esCambioRelevante(cambio: CambioCampo): boolean {
  const { antes, despues } = cambio
  if (despues.tipo === 'desconocido' || antes.tipo === 'desconocido') return false
  const numericos = new Set(['entero', 'decimal'])
  if (numericos.has(antes.tipo) && numericos.has(despues.tipo)) return false
  return true
}
