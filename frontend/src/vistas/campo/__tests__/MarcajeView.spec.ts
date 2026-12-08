import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Trabajador } from '@compartido/tipos'
import { useJornada } from '@/stores/jornada'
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

const respuestas: Record<string, unknown> = {
  '/api/trabajadores': trabajadores,
  '/api/catalogos': {
    empresa: { id: 'E', nombre: 'Demo' },
    fundos: [{ id: 'F1', nombre: 'Las Palmeras' }],
    lotes: [{ id: 'L-101', nombre: 'Lote 101', fundoId: 'F1', centroCostoIds: ['CC-101'] }],
    centrosCosto: [{ id: 'CC-101', codigo: 'COS-101', nombre: 'Cosecha lote 101' }],
    tiposPlanilla: [],
    actividades: [{ id: 'ACT-COSECHA', nombre: 'Cosecha', habilitada: true }],
    labores: [{ id: 'LAB-RECOLECCION', nombre: 'Recolección', actividadId: 'ACT-COSECHA' }],
  },
  '/api/campo/configuracion': {
    lectura: { patronSku: '^J-\\d{6}$', patronTrabajador: '^\\d{8}$', minutosMaxGrupo: null },
    metaJabasDia: 35,
  },
}

vi.mock('@/api/cliente', () => ({
  // El envío de lotes queda «sin respuesta», como sin señal: todo se guarda en el equipo.
  api: vi.fn<(ruta: string) => Promise<unknown>>(async (ruta: string) =>
    ruta in respuestas ? respuestas[ruta] : new Promise(() => undefined),
  ),
  ErrorApi: class extends Error {},
}))

function fijarLugar() {
  useJornada().fijarContexto({
    fundoId: 'F1',
    loteId: 'L-101',
    centroCostoId: 'CC-101',
    actividadId: 'ACT-COSECHA',
    laborId: 'LAB-RECOLECCION',
    nombres: {
      fundo: 'Las Palmeras',
      lote: 'Lote 101',
      centroCosto: 'COS-101',
      actividad: 'Cosecha',
      labor: 'Recolección',
    },
  })
}

async function montar({ conLugar = true } = {}) {
  if (conLugar) fijarLugar()
  const w = mount(MarcajeView, { global: { stubs: { RouterLink: true } } })
  await flushPromises()
  return w
}

const boton = (w: Awaited<ReturnType<typeof montar>>, texto: string) =>
  w.findAll('button').find((b) => b.text().includes(texto))!

describe('pantalla de marcaje: una sola ventana', () => {
  beforeEach(() => {
    // Almacenamiento del equipo en memoria (Node trae su propio `localStorage`, sin archivo).
    const datos = new Map<string, string>()
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => datos.get(k) ?? null,
      setItem: (k: string, v: string) => void datos.set(k, v),
      removeItem: (k: string) => void datos.delete(k),
      clear: () => datos.clear(),
    })
    setActivePinia(createPinia())
  })

  it('sin lugar de trabajo pide elegirlo antes de escanear', async () => {
    const w = await montar({ conLugar: false })
    expect(w.text()).toContain('Elija dónde trabaja hoy')
    expect(boton(w, 'Simular una lectura')).toBeUndefined()
  })

  it('con lugar elegido empieza pidiendo el fotocheck del trabajador', async () => {
    const w = await montar()
    expect(w.find('.lugar h1').text()).toBe('Las Palmeras · Lote 101')
    expect(w.text()).toContain('Escanee el fotocheck del trabajador')
    expect(w.find('.trabajador').exists()).toBe(false)
  })

  it('fotocheck → jabas → repetida → otro trabajador → jaba ajena → cesado', async () => {
    const w = await montar()
    const simular = async () => {
      await boton(w, 'Simular una lectura').trigger('click')
    }

    await simular() // fotocheck de Jorge
    expect(w.find('.trabajador h2').text()).toBe('García Rojas, Jorge')
    expect(w.find('.lectura').text()).toContain('Trabajador listo')

    await simular() // jaba 1
    await simular() // jaba 2
    expect(w.find('.conteo strong').text()).toBe('2')

    await simular() // jaba 2 otra vez: el otro lado de la jaba
    expect(w.find('.lectura').text()).toContain('no suma')
    expect(w.find('.conteo strong').text()).toBe('2')

    await simular() // jaba 3
    await simular() // fotocheck de Ana: cambia de trabajador sin salir de la pantalla
    expect(w.find('.trabajador h2').text()).toBe('Quispe Flores, Ana')
    expect(w.find('.conteo strong').text()).toBe('0')

    await simular() // jaba 4
    await simular() // jaba 1, que es de Jorge
    expect(w.find('.lectura').text()).toContain('ya es de otro trabajador')
    expect(w.find('.conteo strong').text()).toBe('1')

    await simular() // jaba 5
    await simular() // fotocheck de un trabajador cesado
    expect(w.find('.lectura').text()).toContain('cesado o de vacaciones')
    expect(w.find('.trabajador h2').text()).toBe('Quispe Flores, Ana') // no cambia

    // 5 jabas guardadas en el equipo, esperando señal.
    expect(w.find('.conexion').text()).toContain('5')
    expect(useJornada().jabasHoy).toHaveLength(5)
  })

  it('deshacer quita la última jaba y ya no cuenta', async () => {
    const w = await montar()
    for (let i = 0; i < 3; i++) await boton(w, 'Simular una lectura').trigger('click')
    expect(w.find('.conteo strong').text()).toBe('2')

    // El botón nombra la jaba que quitaría: la última sumada.
    const ultima = useJornada().jabasHoy.at(-1)!.sku
    expect(boton(w, 'Deshacer').text()).toContain(ultima)
    await boton(w, 'Deshacer').trigger('click')
    expect(w.find('.conteo strong').text()).toBe('1')
    expect(w.find('.lectura').text()).toContain('Deshecha')
  })

  it('no ofrece deshacer jabas de un trabajador que ya no está en pantalla', async () => {
    const w = await montar()
    // Jorge + 2 jabas, repetida, otra jaba, y el fotocheck de Ana.
    for (let i = 0; i < 6; i++) await boton(w, 'Simular una lectura').trigger('click')
    expect(w.find('.trabajador h2').text()).toBe('Quispe Flores, Ana')
    expect(boton(w, 'Deshacer')).toBeUndefined()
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
    expect(useJornada().jabasHoy[0]?.origen).toBe('manual')
  })

  it('no acepta el código vacío', async () => {
    const w = await montar()
    await boton(w, 'Ingresar código a mano').trigger('click')
    await w.find('form.manual').trigger('submit')
    expect(w.find('#codigo-error').text()).toContain('Escriba el DNI')
  })
})
