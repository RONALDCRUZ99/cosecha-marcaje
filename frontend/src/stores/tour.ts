/**
 * Estado del recorrido guiado: qué rol, en qué paso, y si ya se vio (se guarda en el equipo
 * para no volver a ofrecerlo en cada ingreso).
 */
import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import type { Rol } from '@compartido/tipos'
import { PASOS } from '@/tour/pasos'

const clave = (rol: Rol) => `picklog:tour:${rol}`

export const useTour = defineStore('tour', () => {
  const rol = ref<Rol | null>(null)
  const indice = ref(0)

  const pasos = computed(() => (rol.value ? PASOS[rol.value] : []))
  const paso = computed(() => pasos.value[indice.value])
  const activo = computed(() => !!paso.value)

  function visto(r: Rol): boolean {
    try {
      return localStorage.getItem(clave(r)) === 'visto'
    } catch {
      return true // sin almacenamiento no se insiste en cada pantalla
    }
  }

  function marcarVisto(r: Rol) {
    try {
      localStorage.setItem(clave(r), 'visto')
    } catch {
      // nada que hacer
    }
  }

  function iniciar(r: Rol) {
    rol.value = r
    indice.value = 0
  }

  function siguiente() {
    if (indice.value < pasos.value.length - 1) indice.value++
    else terminar()
  }

  function anterior() {
    if (indice.value > 0) indice.value--
  }

  function terminar() {
    if (rol.value) marcarVisto(rol.value)
    rol.value = null
    indice.value = 0
  }

  return { rol, indice, pasos, paso, activo, visto, iniciar, siguiente, anterior, terminar }
})
