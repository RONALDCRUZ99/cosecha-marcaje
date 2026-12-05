import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import type { Usuario } from '@compartido/tipos'
import { api } from '@/api/cliente'

interface SesionGuardada {
  token: string
  expira: string
  usuario: Usuario
}

const CLAVE = 'picklog.sesion'

function leerGuardada(): SesionGuardada | null {
  try {
    const texto = localStorage.getItem(CLAVE)
    if (!texto) return null
    const s = JSON.parse(texto) as SesionGuardada
    return Date.parse(s.expira) > Date.now() ? s : null
  } catch {
    return null
  }
}

function guardar(s: SesionGuardada | null) {
  try {
    if (s) localStorage.setItem(CLAVE, JSON.stringify(s))
    else localStorage.removeItem(CLAVE)
  } catch {
    // Sin almacenamiento (modo privado): la sesión dura lo que la pestaña.
  }
}

export const useSesion = defineStore('sesion', () => {
  const actual = ref<SesionGuardada | null>(leerGuardada())

  const usuario = computed(() => actual.value?.usuario ?? null)
  const token = computed(() => actual.value?.token ?? null)
  const activa = computed(() => actual.value !== null)
  const inicio = computed(() => (usuario.value?.rol === 'admin' ? '/admin' : '/campo'))

  async function ingresar(nombreUsuario: string, clave: string) {
    const r = await api<SesionGuardada>('/api/auth/login', {
      metodo: 'POST',
      cuerpo: { usuario: nombreUsuario, clave, dispositivo: 'web' },
    })
    actual.value = r
    guardar(r)
  }

  function salir() {
    actual.value = null
    guardar(null)
  }

  return { usuario, token, activa, inicio, ingresar, salir }
})
