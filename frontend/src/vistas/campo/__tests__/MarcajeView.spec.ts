import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Trabajador } from '@compartido/tipos'
import MarcajeView from '../MarcajeView.vue'

const trabajadores: Trabajador[] = [
  {
    id: 'T001',
    identificador: '43084961',
    nombre: 'GARCÍA ROJAS, JORGE',
    estado: 'activo',
    tipoPlanillaId: 'OBR',
    tipoPago: 'destajo',
  },
  {
    id: 'T002',
    identificador: '71234567',
    nombre: 'QUISPE FLORES, ANA',
    estado: 'activo',
    tipoPlanillaId: 'OBR',
    tipoPago: 'mixto',
  },
  {
    id: 'T038',
    identificador: '40000038',
    nombre: 'TORRES RAMOS, LUIS',
    estado: 'cesado',
    tipoPlanillaId: 'EVE',
    tipoPago: 'jornal',
  },
]

vi.mock('@/api/cliente', () => ({
  api: vi.fn<() => Promise<Trabajador[]>>(async () => trabajadores),
  ErrorApi: class extends Error {},
}))

async function montar() {
  const w = mount(MarcajeView)
  await flushPromises()
  return w
}

const boton = (w: Awaited<ReturnType<typeof montar>>, texto: string) =>
  w.findAll('button').find((b) => b.text().includes(texto))!

describe('pantalla de marcaje: una sola ventana', () => {
  beforeEach(() => setActivePinia(createPinia()))

  it('empieza pidiendo el fotocheck del trabajador', async () => {
    const w = await montar()
    expect(w.text()).toContain('Escanee el fotocheck del trabajador')
    expect(w.find('.trabajador').exists()).toBe(false)
  })

  it('fotocheck → jabas → repetida → otro trabajador → jaba ajena → cesado', async () => {
    const w = await montar()
    const escanear = async () => {
      await boton(w, 'Escanear').trigger('click')
    }

    await escanear() // fotocheck de Jorge
    expect(w.find('.trabajador h2').text()).toBe('García Rojas, Jorge')
    expect(w.find('.lectura').text()).toContain('Trabajador listo')

    await escanear() // J-900001
    await escanear() // J-900002
    expect(w.find('.conteo strong').text()).toBe('2')

    await escanear() // J-900002 otra vez: el otro lado de la jaba
    expect(w.find('.lectura').text()).toContain('no suma')
    expect(w.find('.conteo strong').text()).toBe('2')

    await escanear() // J-900003
    await escanear() // fotocheck de Ana: cambia de trabajador sin salir de la pantalla
    expect(w.find('.trabajador h2').text()).toBe('Quispe Flores, Ana')
    expect(w.find('.conteo strong').text()).toBe('0')

    await escanear() // J-900004
    await escanear() // J-900001, que es de Jorge
    expect(w.find('.lectura').text()).toContain('ya es de otro trabajador')
    expect(w.find('.conteo strong').text()).toBe('1')

    await escanear() // J-900005
    await escanear() // fotocheck de un trabajador cesado
    expect(w.find('.lectura').text()).toContain('cesado o de vacaciones')
    expect(w.find('.trabajador h2').text()).toBe('Quispe Flores, Ana') // no cambia

    expect(w.find('.conexion').text()).toContain('5') // 5 jabas guardadas en el equipo
  })

  it('el ingreso manual acepta DNI o código de jaba en la misma ventana', async () => {
    const w = await montar()
    await boton(w, 'Ingresar código a mano').trigger('click')
    await w.find('#codigo-manual').setValue('J-000123')
    await w.find('form.manual').trigger('submit')
    expect(w.find('.lectura').text()).toContain('Primero escanee el fotocheck')

    await boton(w, 'Ingresar código a mano').trigger('click')
    await w.find('#codigo-manual').setValue('71234567')
    await w.find('form.manual').trigger('submit')
    expect(w.find('.trabajador h2').text()).toBe('Quispe Flores, Ana')

    await boton(w, 'Ingresar código a mano').trigger('click')
    await w.find('#codigo-manual').setValue('j-000123')
    await w.find('form.manual').trigger('submit')
    expect(w.find('.conteo strong').text()).toBe('1')
  })

  it('no acepta el código vacío', async () => {
    const w = await montar()
    await boton(w, 'Ingresar código a mano').trigger('click')
    await w.find('form.manual').trigger('submit')
    expect(w.find('#codigo-error').text()).toContain('Escriba el DNI')
  })
})
