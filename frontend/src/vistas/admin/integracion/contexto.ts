/**
 * Estado del mapeador compartido entre la vista y los nodos del lienzo (Vue Flow dibuja los
 * nodos por su cuenta, así que el estado les llega por provide/inject y no por props).
 */
import type { ComputedRef, InjectionKey, Ref } from 'vue'
import type { CampoEsquema } from '@compartido/mapeo/tipos'
import type { cambiosRelevantes, FilaDestino } from './mapeador'

export interface CampoNodo extends CampoEsquema {
  /** Campo que el perfil usaba y la API ya no trae (se dibuja para que se vea la línea rota). */
  fantasma?: boolean
}

export interface DatosNodo {
  lado: 'origen' | 'destino'
  titulo: string
  subtitulo: string
  /** Lado que se lee de la API externa (donde se marcan los cambios de esquema). */
  externo: boolean
  campos: CampoNodo[]
}

export interface ContextoMapeador {
  filas: ComputedRef<Map<string, FilaDestino>>
  seleccion: Ref<string | null>
  /** Campos de origen unidos al destino seleccionado. */
  origenesSeleccion: ComputedRef<Set<string>>
  cambios: ComputedRef<ReturnType<typeof cambiosRelevantes>>
  seleccionarDestino: (ruta: string) => void
  seleccionarOrigen: (ruta: string) => void
}

export const CLAVE_MAPEADOR: InjectionKey<ContextoMapeador> = Symbol('mapeador')

/** Id del conector de un campo en su nodo (las rutas tienen puntos y corchetes). */
export const idConector = (indice: number) => `c${indice}`
