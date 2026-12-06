import { ref, shallowRef } from 'vue'
import { ErrorApi } from '@/api/cliente'

/** Carga datos con estado de carga y error legible; `cargar` se puede repetir. */
export function useCarga<T, A extends unknown[]>(fuente: (...args: A) => Promise<T>) {
  const datos = shallowRef<T | null>(null)
  const cargando = ref(false)
  const error = ref('')

  async function cargar(...args: A): Promise<T | null> {
    cargando.value = true
    error.value = ''
    try {
      datos.value = await fuente(...args)
      return datos.value
    } catch (e) {
      error.value = e instanceof ErrorApi ? e.message : 'No se pudo cargar la información.'
      return null
    } finally {
      cargando.value = false
    }
  }

  return { datos, cargando, error, cargar }
}
