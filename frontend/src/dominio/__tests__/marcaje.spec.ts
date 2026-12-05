import { describe, expect, it } from 'vitest'
import {
  cambiarContexto,
  clasificarLectura,
  estadoInicial,
  procesarLectura,
  type ConfigLectura,
  type DependenciasLectura,
  type EstadoMarcaje,
  type ResultadoLectura,
} from '../marcaje'
import { contexto, trabajador } from './fixtures'

const config: ConfigLectura = {
  patronSku: '^J-\\d{6}$',
  patronTrabajador: '^\\d{8}$', // DNI de 8 dígitos
  minutosMaxGrupo: null,
}

const ana = trabajador({ id: 'T1', identificador: '40000001', nombre: 'Ana' })
const beto = trabajador({ id: 'T2', identificador: '40000002', nombre: 'Beto' })
const cesado = trabajador({ id: 'T3', identificador: '40000003', estado: 'cesado' })
const deVacaciones = trabajador({ id: 'T4', identificador: '40000004', estado: 'vacaciones' })
const todos = [ana, beto, cesado, deVacaciones]

function deps(parcial: Partial<ConfigLectura> = {}): DependenciasLectura {
  let n = 0
  return {
    config: { ...config, ...parcial },
    buscarTrabajador: (id) => todos.find((t) => t.identificador === id),
    nuevoId: () => `id-${++n}`,
  }
}

/** Procesa una secuencia de lecturas y devuelve el estado final y todos los resultados. */
function escanear(
  textos: string[],
  opciones: { estado?: EstadoMarcaje; deps?: DependenciasLectura; horas?: string[] } = {},
) {
  let estado = opciones.estado ?? estadoInicial(contexto)
  const d = opciones.deps ?? deps()
  const resultados: ResultadoLectura[] = []
  textos.forEach((texto, i) => {
    const hora = opciones.horas?.[i] ?? '08:00:00'
    const r = procesarLectura(estado, { texto, fechaHora: `2026-12-05T${hora}`, origen: 'qr' }, d)
    estado = r.estado
    resultados.push(r.resultado)
  })
  return { estado, resultados }
}

describe('clasificar lecturas', () => {
  it('distingue SKU, trabajador y desconocido según los patrones configurados', () => {
    expect(clasificarLectura('J-000123', config)).toBe('sku')
    expect(clasificarLectura('40000001', config)).toBe('trabajador')
    expect(clasificarLectura('hola', config)).toBe('desconocida')
  })

  it('permite usar código de trabajador en vez de DNI', () => {
    const porCodigo = { ...config, patronTrabajador: '^TR-\\d{4}$' }
    expect(clasificarLectura('TR-0042', porCodigo)).toBe('trabajador')
    expect(clasificarLectura('40000001', porCodigo)).toBe('desconocida')
  })
})

describe('flujo de marcaje por escaneo', () => {
  it('trabajador → jabas → siguiente trabajador → jabas', () => {
    const { estado, resultados } = escanear([
      '40000001',
      'J-000001',
      'J-000002',
      '40000002',
      'J-000003',
    ])
    expect(resultados.map((r) => r.tipo)).toEqual([
      'trabajador',
      'jaba',
      'jaba',
      'trabajador',
      'jaba',
    ])
    expect(estado.skus).toEqual({ 'J-000001': 'T1', 'J-000002': 'T1', 'J-000003': 'T2' })
  })

  it('copia el contexto de labor (lote, centro de costo, labor…) en cada jaba', () => {
    const { resultados } = escanear(['40000001', 'J-000001'])
    const r = resultados[1]
    expect(r?.tipo).toBe('jaba')
    if (r?.tipo !== 'jaba') return
    expect(r.jaba).toMatchObject({
      sku: 'J-000001',
      trabajadorId: 'T1',
      loteId: 'L1',
      centroCostoId: 'CC1',
      laborId: 'LAB-RECOLECCION',
      anulada: false,
    })
    expect(r.jabasRegistradas).toBe(1)
  })

  it('el mismo SKU leído por el otro lado de la jaba no suma', () => {
    const { estado, resultados } = escanear(['40000001', 'J-000001', 'J-000001'])
    expect(resultados[2]).toEqual({ tipo: 'repetida', sku: 'J-000001' })
    expect(Object.keys(estado.skus)).toHaveLength(1)
  })

  it('rechaza un SKU ya registrado a otro trabajador', () => {
    const { estado, resultados } = escanear(['40000001', 'J-000001', '40000002', 'J-000001'])
    expect(resultados[3]).toMatchObject({ tipo: 'rechazada', motivo: 'sku-de-otro-trabajador' })
    expect(estado.skus['J-000001']).toBe('T1')
  })

  it('rechaza un SKU si todavía no se escaneó un trabajador', () => {
    const { resultados } = escanear(['J-000001'])
    expect(resultados[0]).toMatchObject({ tipo: 'rechazada', motivo: 'sin-trabajador' })
  })

  it('rechaza trabajadores cesados, de vacaciones o desconocidos', () => {
    const { resultados } = escanear(['40000003', '40000004', '49999999'])
    expect(resultados.map((r) => (r.tipo === 'rechazada' ? r.motivo : r.tipo))).toEqual([
      'trabajador-no-activo',
      'trabajador-no-activo',
      'trabajador-no-encontrado',
    ])
  })

  it('un trabajador rechazado no cambia el grupo actual', () => {
    const { estado, resultados } = escanear(['40000001', '40000003', 'J-000001'])
    expect(resultados[2]).toMatchObject({ tipo: 'jaba' })
    expect(estado.skus['J-000001']).toBe('T1')
  })

  it('rechaza lecturas con formato desconocido', () => {
    const { resultados } = escanear(['40000001', 'ABC'])
    expect(resultados[1]).toMatchObject({ tipo: 'rechazada', motivo: 'formato-desconocido' })
  })

  it('no acepta lecturas sin contexto de labor elegido', () => {
    const { resultados } = escanear(['40000001'], { estado: estadoInicial(null) })
    expect(resultados[0]).toMatchObject({ tipo: 'rechazada', motivo: 'sin-contexto' })
  })

  it('volver a escanear al mismo trabajador continúa su conteo', () => {
    const { resultados } = escanear(['40000001', 'J-000001', '40000002', '40000001', 'J-000002'])
    expect(resultados[3]).toMatchObject({ tipo: 'trabajador', jabasRegistradas: 1 })
    expect(resultados[4]).toMatchObject({ tipo: 'jaba', jabasRegistradas: 2 })
  })

  it('ignora espacios alrededor de la lectura', () => {
    const { resultados } = escanear([' 40000001 ', 'J-000001\n'])
    expect(resultados[1]).toMatchObject({ tipo: 'jaba' })
  })

  it('cambiar el contexto cierra el grupo pero conserva los SKU ya leídos', () => {
    const primero = escanear(['40000001', 'J-000001'])
    const estado = cambiarContexto(primero.estado, { ...contexto, loteId: 'L2' })
    expect(estado.grupo).toBeNull()
    const { resultados } = escanear(['J-000002', '40000002', 'J-000001'], { estado })
    expect(resultados[0]).toMatchObject({ motivo: 'sin-trabajador' })
    expect(resultados[2]).toMatchObject({ motivo: 'sku-de-otro-trabajador' })
  })
})

describe('vencimiento del grupo por tiempo (configurable)', () => {
  it('sin límite configurado, el grupo no vence', () => {
    const { resultados } = escanear(['40000001', 'J-000001'], { horas: ['08:00:00', '12:00:00'] })
    expect(resultados[1]).toMatchObject({ tipo: 'jaba' })
  })

  it('con límite, rechaza el SKU y cierra el grupo si pasó demasiado tiempo', () => {
    const d = deps({ minutosMaxGrupo: 10 })
    const { estado, resultados } = escanear(['40000001', 'J-000001', 'J-000002'], {
      deps: d,
      horas: ['08:00:00', '08:09:00', '08:20:00'],
    })
    expect(resultados[1]).toMatchObject({ tipo: 'jaba' })
    expect(resultados[2]).toMatchObject({ tipo: 'rechazada', motivo: 'grupo-vencido' })
    expect(estado.grupo).toBeNull()
  })

  it('cada jaba válida renueva el tiempo del grupo', () => {
    const { resultados } = escanear(['40000001', 'J-000001', 'J-000002', 'J-000003'], {
      deps: deps({ minutosMaxGrupo: 10 }),
      horas: ['08:00:00', '08:08:00', '08:16:00', '08:24:00'],
    })
    expect(resultados.slice(1).every((r) => r.tipo === 'jaba')).toBe(true)
  })
})
