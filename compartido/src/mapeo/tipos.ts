/**
 * Tipos del motor de mapeo: describe la forma de una API (esquema) y cómo se homologa con
 * la nuestra (perfil). Un perfil se configura una vez —en el mapeador visual— y no requiere
 * programar.
 *
 * Rutas de campo: notación con puntos para objetos (`trabajador.documento.numero`) y `[]`
 * para listas (`Detalle[].CantidadJabas`). Se admite un nivel de listas de objetos.
 */

export type TipoDato =
  | 'texto'
  | 'entero'
  | 'decimal'
  | 'booleano'
  | 'fecha'
  | 'fechaHora'
  | 'lista'
  | 'objeto'
  | 'desconocido'

export type FormatoFecha = 'AAAA-MM-DD' | 'DD/MM/AAAA' | 'MM/DD/AAAA' | 'AAAAMMDD'

export interface CampoEsquema {
  ruta: string
  tipo: TipoDato
  /** Para listas de valores simples (p. ej. lista de textos). */
  tipoElemento?: TipoDato
  /** Para fechas. */
  formato?: FormatoFecha
  /** Decimales máximos permitidos (p. ej. 2 para importes). */
  decimales?: number
  obligatorio: boolean
  /** Admite `null`. */
  anulable: boolean
  ejemplo?: unknown
  /** Otros nombres con los que este campo suele aparecer en otras APIs (para sugerencias). */
  alias?: string[]
  descripcion?: string
}

export interface Esquema {
  campos: CampoEsquema[]
}

export type ValorSimple = string | number | boolean | null

export type Transformacion =
  | { tipo: 'fecha'; desde: FormatoFecha; hacia: FormatoFecha }
  | { tipo: 'mayusculas' }
  | { tipo: 'minusculas' }
  | { tipo: 'recortar' }
  | { tipo: 'rellenarIzquierda'; largo: number; caracter: string }
  | { tipo: 'aTexto' }
  | { tipo: 'aNumero' }
  | { tipo: 'aEntero' }
  | { tipo: 'centimosADecimal' }
  | { tipo: 'decimalACentimos' }
  | { tipo: 'minutosAHoras'; decimales: number }
  | { tipo: 'redondear'; decimales: number }

export interface Equivalencia {
  origen: ValorSimple
  destino: ValorSimple
}

/** Una línea del mapeador: de dónde sale el valor de un campo de destino. */
export interface Relacion {
  destino: string
  /** Ruta en el origen. Si no hay, se usa `constante`. */
  origen?: string
  constante?: ValorSimple
  /** Tabla de equivalencias de valores (p. ej. `"A"` → `"activo"`). */
  equivalencias?: Equivalencia[]
  transformaciones?: Transformacion[]
  /** Valor si el origen viene vacío. */
  porDefecto?: ValorSimple
}

export type Direccion = 'entrada' | 'salida'

export interface PerfilMapeo {
  id: string
  nombre: string
  direccion: Direccion
  /** Recurso de la API al que se aplica (p. ej. `personal`, `catalogos/lotes`). */
  recurso: string
  version: number
  esquemaOrigen: Esquema
  esquemaDestino: Esquema
  /** Huella del esquema de origen cuando se guardó el perfil; detecta cambios de la API. */
  huellaOrigen: string
  /** Huella del esquema de destino (perfiles de salida: detecta cambios del contrato del ERP). */
  huellaDestino?: string
  relaciones: Relacion[]
  actualizado: string
}

export interface ErrorMapeo {
  /** Campo de destino (con índice si es de una lista: `Detalle[3].Fecha`). */
  campo: string
  mensaje: string
  valor?: unknown
}

export type EstadoRelacion = 'ok' | 'requiere-transformacion' | 'incompatible' | 'campo-inexistente'
