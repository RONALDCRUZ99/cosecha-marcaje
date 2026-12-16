import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import router from '@/router'
import { useTour } from '@/stores/tour'
import { PASOS } from '../pasos'

describe('recorrido guiado', () => {
  beforeEach(() => {
    const datos = new Map<string, string>()
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => datos.get(k) ?? null,
      setItem: (k: string, v: string) => void datos.set(k, v),
      removeItem: (k: string) => void datos.delete(k),
      clear: () => datos.clear(),
    })
    setActivePinia(createPinia())
  })

  it('cada paso abre una pantalla que existe y del rol correcto', () => {
    const rutas = new Map(router.getRoutes().map((r) => [r.name, r.path] as const))
    for (const [rol, pasos] of Object.entries(PASOS)) {
      expect(pasos.length).toBeGreaterThan(0)
      for (const p of pasos) {
        const ruta = rutas.get(p.ruta)
        expect(ruta, `${rol}: ${p.ruta}`).toBeDefined()
        expect(ruta?.startsWith(rol === 'admin' ? '/admin' : '/campo')).toBe(true)
      }
    }
  })

  it('avanza, retrocede y al terminar queda como visto', () => {
    const tour = useTour()
    expect(tour.visto('campo')).toBe(false)
    tour.iniciar('campo')
    expect(tour.paso?.ruta).toBe('inicio')
    tour.anterior()
    expect(tour.indice).toBe(0)
    tour.siguiente()
    tour.siguiente()
    expect(tour.indice).toBe(2)
    for (let i = 0; i < PASOS.campo.length; i++) tour.siguiente()
    expect(tour.activo).toBe(false)
    expect(tour.visto('campo')).toBe(true)
    expect(tour.visto('admin')).toBe(false)
  })

  it('salir a mitad también cuenta como visto', () => {
    const tour = useTour()
    tour.iniciar('admin')
    tour.siguiente()
    tour.terminar()
    expect(tour.activo).toBe(false)
    expect(tour.visto('admin')).toBe(true)
  })
})
