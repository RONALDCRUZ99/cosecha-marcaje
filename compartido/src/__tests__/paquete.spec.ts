import { describe, expect, it } from 'vitest'
import { armarPaquete, repartir } from '../paquete'
import { jaba, jabas, parametros, trabajador } from './fixtures'

describe('repartir', () => {
  it('reparte en proporción sin perder unidades', () => {
    expect(repartir(100, [1, 1, 1])).toEqual([34, 33, 33])
    expect(repartir(480, [30, 10])).toEqual([360, 120])
    expect(repartir(7, [0, 0])).toEqual([7, 0])
    expect(repartir(5, [])).toEqual([])
  })
})

describe('armar paquete de cosecha', () => {
  const ana = trabajador({ id: 'T1', tipoPago: 'destajo' })
  const beto = trabajador({ id: 'T2', tipoPago: 'jornal' })
  const base = {
    id: 'REP-1',
    empresaId: 'E1',
    desde: '2026-12-05',
    hasta: '2026-12-05',
    trabajadores: [ana, beto],
    parametros,
  }

  it('una línea por trabajador y día, con horas y monto del día', () => {
    const { paquete, advertencias } = armarPaquete({
      ...base,
      jabas: [...jabas(40, { trabajadorId: 'T1' }), jaba({ trabajadorId: 'T1', anulada: true })],
      horas: [{ trabajadorId: 'T1', fecha: '2026-12-05', minutos: 480 }],
    })
    expect(advertencias).toEqual([])
    expect(paquete).toMatchObject({ id: 'REP-1', fecha: '2026-12-05', empresaId: 'E1' })
    expect(paquete.detalle).toEqual([
      {
        trabajadorId: 'T1',
        fecha: '2026-12-05',
        centroCostoId: 'CC1',
        laborId: 'LAB-RECOLECCION',
        jabas: 40,
        minutos: 480,
        monto: 6000, // destajo: 40 × S/ 1.50
      },
    ])
  })

  it('si el trabajador estuvo en dos centros de costo, reparte horas y monto', () => {
    const { paquete } = armarPaquete({
      ...base,
      jabas: [
        ...jabas(30, { trabajadorId: 'T2', centroCostoId: 'CC1' }),
        ...jabas(10, { trabajadorId: 'T2', centroCostoId: 'CC2' }),
      ],
      horas: [{ trabajadorId: 'T2', fecha: '2026-12-05', minutos: 480 }],
    })
    expect(paquete.detalle.map((l) => [l.centroCostoId, l.jabas, l.minutos, l.monto])).toEqual([
      ['CC1', 30, 360, 6000],
      ['CC2', 10, 120, 2000],
    ])
  })

  it('respeta el rango de fechas y avisa horas sin jabas', () => {
    const { paquete, advertencias } = armarPaquete({
      ...base,
      jabas: jabas(5, { trabajadorId: 'T1', fecha: '2026-12-04' }),
      horas: [{ trabajadorId: 'T2', fecha: '2026-12-05', minutos: 300 }],
    })
    expect(paquete.detalle).toEqual([])
    expect(advertencias).toEqual(['T2 tiene horas el 2026-12-05 pero ninguna jaba'])
  })

  it('avisa jabas de alguien que ya no está en la planilla', () => {
    const { paquete, advertencias } = armarPaquete({
      ...base,
      jabas: jabas(2, { trabajadorId: 'T9' }),
      horas: [],
    })
    expect(paquete.detalle).toEqual([])
    expect(advertencias[0]).toContain('T9')
  })
})
