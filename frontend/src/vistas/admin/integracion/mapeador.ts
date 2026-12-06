/**
 * Lógica del mapeador visual, sin Vue: qué estado tiene cada campo de destino, qué
 * sugerencias quedan por revisar y cómo se describen tipos y conversiones en pantalla.
 * El semáforo y la validación son los mismos del backend (`@compartido/mapeo`).
 */
import { validarPerfil, type ValidacionPerfil } from '@compartido/mapeo/aplicar'
import { esCambioRelevante, type ComparacionEsquemas } from '@compartido/mapeo/esquema'
import { leerRuta } from '@compartido/mapeo/rutas'
import type { Sugerencia } from '@compartido/mapeo/sugerir'
import type { EvaluacionRelacion } from '@compartido/mapeo/transformar'
import type {
  CampoEsquema,
  Esquema,
  FormatoFecha,
  Relacion,
  Transformacion,
  ValorSimple,
} from '@compartido/mapeo/tipos'
import type { Component } from 'vue'
import { ArrowRightLeft, Check, CircleAlert, CircleSlash, Minus } from 'lucide-vue-next'
import type { TipoEstado } from '@/componentes/PlEstado.vue'

/** Estado de un campo de destino en el mapeador. */
export type EstadoCampo = 'ok' | 'convertir' | 'error' | 'falta' | 'libre'

export interface FilaDestino {
  campo: CampoEsquema
  relacion?: Relacion
  evaluacion?: EvaluacionRelacion
  estado: EstadoCampo
  /** Sugerencia aún no aplicada para este campo. */
  sugerencia?: Sugerencia
  /** Mensaje de validación del perfil para este campo (p. ej. obligatorio sin relación). */
  errores: string[]
}

export const PRESENTACION_ESTADO: Record<
  EstadoCampo,
  { tipo: TipoEstado; texto: string; icono: Component }
> = {
  ok: { tipo: 'ok', texto: 'Compatible', icono: Check },
  convertir: { tipo: 'repetida', texto: 'Requiere conversión', icono: ArrowRightLeft },
  error: { tipo: 'rechazo', texto: 'No calza', icono: CircleSlash },
  falta: { tipo: 'rechazo', texto: 'Obligatorio sin relación', icono: CircleAlert },
  libre: { tipo: 'cola', texto: 'Sin relación', icono: Minus },
}

/** Campos que se pueden unir con una línea (las listas de objetos y los objetos no). */
export function esMapeable(c: CampoEsquema): boolean {
  return c.tipo !== 'objeto' && !(c.tipo === 'lista' && c.tipoElemento === 'objeto')
}

export function filasDestino(
  esquemaDestino: Esquema,
  relaciones: Relacion[],
  validacion: ValidacionPerfil,
  sugerencias: Sugerencia[],
): FilaDestino[] {
  return esquemaDestino.campos.filter(esMapeable).map((campo) => {
    const i = relaciones.findIndex((r) => r.destino === campo.ruta)
    const relacion = i === -1 ? undefined : relaciones[i]
    const evaluacion = i === -1 ? undefined : validacion.relaciones[i]
    const errores = validacion.errores.filter((e) => e.campo === campo.ruta).map((e) => e.mensaje)
    let estado: EstadoCampo
    if (!evaluacion) estado = errores.length ? 'falta' : 'libre'
    else if (evaluacion.estado === 'ok') estado = errores.length ? 'error' : 'ok'
    else if (evaluacion.estado === 'requiere-transformacion') estado = 'convertir'
    else estado = 'error'
    const s = sugerencias.find((x) => x.destino === campo.ruta)
    const sugerencia =
      s &&
      (estado === 'libre' || estado === 'falta' || estado === 'error') &&
      s.origen !== relacion?.origen
        ? s
        : undefined
    return {
      campo,
      ...(relacion ? { relacion } : {}),
      ...(evaluacion ? { evaluacion } : {}),
      estado,
      ...(sugerencia ? { sugerencia } : {}),
      errores,
    }
  })
}

export function validar(esquemaOrigen: Esquema, esquemaDestino: Esquema, relaciones: Relacion[]) {
  return validarPerfil({ relaciones, esquemaOrigen, esquemaDestino })
}

/** Relación nueva desde una sugerencia (con su conversión, si la trae). */
export function desdeSugerencia(s: Sugerencia, anterior?: Relacion): Relacion {
  return {
    ...(anterior?.equivalencias ? { equivalencias: anterior.equivalencias } : {}),
    ...(anterior?.porDefecto !== undefined ? { porDefecto: anterior.porDefecto } : {}),
    destino: s.destino,
    origen: s.origen,
    ...(s.transformaciones?.length ? { transformaciones: s.transformaciones } : {}),
  }
}

/** Reemplaza (o agrega) la relación de un destino, sin tocar las demás ni su orden. */
export function conRelacion(relaciones: Relacion[], nueva: Relacion): Relacion[] {
  const i = relaciones.findIndex((r) => r.destino === nueva.destino)
  if (i === -1) return [...relaciones, nueva]
  return relaciones.map((r, j) => (j === i ? nueva : r))
}

export function sinRelacion(relaciones: Relacion[], destino: string): Relacion[] {
  return relaciones.filter((r) => r.destino !== destino)
}

/** Campos de la API que cambiaron de un modo que importa (para marcarlos en el lienzo). */
export function cambiosRelevantes(c: ComparacionEsquemas | undefined) {
  return {
    agregados: new Set(c?.agregados ?? []),
    eliminados: new Set(c?.eliminados ?? []),
    cambiados: new Map(
      (c?.cambiados ?? []).filter(esCambioRelevante).map((x) => [x.ruta, x] as const),
    ),
  }
}

export function hayCambios(c: ComparacionEsquemas | undefined): boolean {
  const r = cambiosRelevantes(c)
  return r.agregados.size + r.eliminados.size + r.cambiados.size > 0
}

// ── Textos de pantalla ───────────────────────────────────────────────────────

export function tipoLegible(
  c: Pick<CampoEsquema, 'tipo' | 'formato' | 'tipoElemento' | 'decimales'>,
): string {
  switch (c.tipo) {
    case 'texto':
      return 'texto'
    case 'entero':
      return 'entero'
    case 'decimal':
      return c.decimales !== undefined ? `decimal (${c.decimales})` : 'decimal'
    case 'booleano':
      return 'sí / no'
    case 'fecha':
      return `fecha ${c.formato ?? 'AAAA-MM-DD'}`
    case 'fechaHora':
      return 'fecha y hora'
    case 'lista':
      return c.tipoElemento && c.tipoElemento !== 'objeto'
        ? `lista de ${tipoLegible({ tipo: c.tipoElemento })}`
        : 'lista'
    case 'objeto':
      return 'objeto'
    default:
      return 'sin datos'
  }
}

export const FORMATOS_FECHA: FormatoFecha[] = ['AAAA-MM-DD', 'DD/MM/AAAA', 'MM/DD/AAAA', 'AAAAMMDD']

/** Conversiones que se pueden agregar desde el editor, con sus parámetros iniciales. */
export const CONVERSIONES: { nombre: string; crear: () => Transformacion }[] = [
  {
    nombre: 'Cambiar formato de fecha',
    crear: () => ({ tipo: 'fecha', desde: 'DD/MM/AAAA', hacia: 'AAAA-MM-DD' }),
  },
  { nombre: 'A texto', crear: () => ({ tipo: 'aTexto' }) },
  { nombre: 'A número', crear: () => ({ tipo: 'aNumero' }) },
  { nombre: 'A entero', crear: () => ({ tipo: 'aEntero' }) },
  { nombre: 'Mayúsculas', crear: () => ({ tipo: 'mayusculas' }) },
  { nombre: 'Minúsculas', crear: () => ({ tipo: 'minusculas' }) },
  { nombre: 'Quitar espacios', crear: () => ({ tipo: 'recortar' }) },
  {
    nombre: 'Rellenar a la izquierda',
    crear: () => ({ tipo: 'rellenarIzquierda', largo: 8, caracter: '0' }),
  },
  { nombre: 'Redondear', crear: () => ({ tipo: 'redondear', decimales: 2 }) },
  { nombre: 'Céntimos a soles', crear: () => ({ tipo: 'centimosADecimal' }) },
  { nombre: 'Soles a céntimos', crear: () => ({ tipo: 'decimalACentimos' }) },
  { nombre: 'Minutos a horas', crear: () => ({ tipo: 'minutosAHoras', decimales: 2 }) },
]

export function conversionLegible(t: Transformacion): string {
  switch (t.tipo) {
    case 'fecha':
      return `${t.desde} → ${t.hacia}`
    case 'aTexto':
      return 'a texto'
    case 'aNumero':
      return 'a número'
    case 'aEntero':
      return 'a entero'
    case 'mayusculas':
      return 'mayúsculas'
    case 'minusculas':
      return 'minúsculas'
    case 'recortar':
      return 'sin espacios'
    case 'rellenarIzquierda':
      return `rellenar a ${t.largo} con «${t.caracter}»`
    case 'redondear':
      return `redondear a ${t.decimales}`
    case 'centimosADecimal':
      return 'céntimos → soles'
    case 'decimalACentimos':
      return 'soles → céntimos'
    case 'minutosAHoras':
      return 'minutos → horas'
  }
}

/** Resumen corto de lo que hace una relación además de copiar el valor (etiqueta de la línea). */
export function resumenRelacion(r: Relacion): string {
  const partes: string[] = []
  if (r.equivalencias?.length) {
    partes.push(
      `${r.equivalencias.length} ${r.equivalencias.length === 1 ? 'equivalencia' : 'equivalencias'}`,
    )
  }
  for (const t of r.transformaciones ?? []) partes.push(conversionLegible(t))
  return partes.join(' · ')
}

/** Valores distintos que trae la muestra en un campo de origen (pista para las equivalencias). */
export function valoresEnMuestra(muestra: unknown[], ruta: string, maximo = 8): ValorSimple[] {
  if (ruta.includes('[]')) return []
  const vistos = new Set<string>()
  const valores: ValorSimple[] = []
  for (const registro of muestra) {
    const v = leerRuta(registro, ruta)
    if (v === undefined || (typeof v === 'object' && v !== null)) continue
    const clave = JSON.stringify(v)
    if (vistos.has(clave)) continue
    vistos.add(clave)
    valores.push(v as ValorSimple)
    if (valores.length >= maximo) break
  }
  return valores
}

/** Lee lo escrito en un campo de texto como valor del tipo que espera el destino. */
export function leerValor(texto: string, campo?: Pick<CampoEsquema, 'tipo'>): ValorSimple {
  const t = texto.trim()
  if (t === '') return null
  if (campo?.tipo === 'entero' || campo?.tipo === 'decimal') {
    const n = Number(t.replace(',', '.'))
    return Number.isFinite(n) ? n : t
  }
  if (campo?.tipo === 'booleano') {
    if (/^(s[ií]|true|1)$/i.test(t)) return true
    if (/^(no|false|0)$/i.test(t)) return false
  }
  return t
}

export function escribirValor(v: ValorSimple | undefined): string {
  if (v === undefined || v === null) return ''
  if (typeof v === 'boolean') return v ? 'sí' : 'no'
  return String(v)
}

/**
 * Ordena los campos de un lado del lienzo según la posición del campo con el que se unen en
 * el otro lado, para que las líneas no se crucen. Los no unidos van al final; los campos de
 * una lista quedan siempre debajo de su cabecera.
 */
export function ordenarPorPareja<T extends Pick<CampoEsquema, 'ruta'>>(
  campos: T[],
  posicionPareja: (ruta: string) => number | undefined,
): T[] {
  const SIN = Number.MAX_SAFE_INTEGER
  const lista = (ruta: string) =>
    ruta.includes('[]') ? ruta.slice(0, ruta.indexOf('[]')) : undefined
  const propia = new Map(campos.map((c) => [c.ruta, posicionPareja(c.ruta) ?? SIN]))
  const grupo = new Map<string, number>()
  for (const c of campos) {
    const l = lista(c.ruta)
    if (l !== undefined) grupo.set(l, Math.min(grupo.get(l) ?? SIN, propia.get(c.ruta) ?? SIN))
  }
  const clave = (c: T) => {
    const l = lista(c.ruta)
    if (l !== undefined) return [grupo.get(l) ?? SIN, 1, propia.get(c.ruta) ?? SIN] as const
    if (grupo.has(c.ruta)) return [grupo.get(c.ruta) ?? SIN, 0, 0] as const
    return [propia.get(c.ruta) ?? SIN, 0, 0] as const
  }
  return campos
    .map((c, i) => ({ c, i, k: clave(c) }))
    .sort((a, b) => a.k[0] - b.k[0] || a.k[1] - b.k[1] || a.k[2] - b.k[2] || a.i - b.i)
    .map((x) => x.c)
}

/** Versión corta de una conversión, para la etiqueta de la línea en el lienzo. */
export function conversionCorta(t: Transformacion): string {
  switch (t.tipo) {
    case 'fecha':
      return t.hacia === 'AAAA-MM-DD' ? 'fecha → ISO' : `fecha → ${t.hacia}`
    case 'minutosAHoras':
      return 'a horas'
    case 'centimosADecimal':
      return 'a soles'
    case 'decimalACentimos':
      return 'a céntimos'
    case 'rellenarIzquierda':
      return `rellenar ${t.largo}`
    default:
      return conversionLegible(t)
  }
}

/**
 * Etiqueta de la línea del lienzo: el estado cuando no es «compatible» (así el semáforo no
 * depende solo del color) y, si no, lo que hace la relación además de copiar el valor.
 */
export function etiquetaLinea(f: Pick<FilaDestino, 'estado' | 'relacion'>): string {
  if (f.estado === 'convertir') return 'falta convertir'
  if (f.estado === 'error' || f.estado === 'falta') return 'no calza'
  if (!f.relacion) return ''
  const partes: string[] = []
  const n = f.relacion.equivalencias?.length ?? 0
  if (n) partes.push(`${n} equiv.`)
  for (const t of f.relacion.transformaciones ?? []) partes.push(conversionCorta(t))
  return partes.join(' · ')
}
