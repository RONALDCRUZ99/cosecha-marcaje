import { computed, ref } from 'vue'
import { panel } from '@/api/admin'

/**
 * Rango de fechas de los filtros. Propone los días que tienen jabas registradas y empieza en el
 * más reciente.
 */
export function useRango() {
  const fechas = ref<string[]>([])
  const desde = ref('')
  const hasta = ref('')
  const valido = computed(() => desde.value !== '' && desde.value <= hasta.value)

  async function iniciar(): Promise<boolean> {
    try {
      const t = await panel.tablero()
      fechas.value = [...t.fechasDisponibles].reverse()
      desde.value = t.fecha
      hasta.value = t.fecha
      return true
    } catch {
      const hoy = new Date().toISOString().slice(0, 10)
      fechas.value = [hoy]
      desde.value = hoy
      hasta.value = hoy
      return false
    }
  }

  return { fechas, desde, hasta, valido, iniciar }
}
