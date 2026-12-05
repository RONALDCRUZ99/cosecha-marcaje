import { describe, expect, it } from 'vitest'
import { calcularPreplanilla } from '../preplanilla'
import type { RegistroHoras } from '../tipos'
import { jaba, jabas, parametros, trabajador } from './fixtures'

const ana = trabajador({ id: 'T1', nombre: 'Ana', tipoPago: 'destajo' })
const beto = trabajador({ id: 'T2', nombre: 'Beto', tipoPago: 'jornal' })
const carla = trabajador({ id: 'T3', nombre: 'Carla', tipoPago: 'mixto' })
const sinTrabajo = trabajador({ id: 'T4', nombre: 'Diego' })

const horas = (trabajadorId: string, fecha: string, minutos: number): RegistroHoras => ({
  trabajadorId,
  fecha,
  minutos,
})

describe('pre-planilla', () => {
  const resultado = calcularPreplanilla({
    trabajadores: [carla, beto, ana, sinTrabajo],
    jabas: [
      ...jabas(50, { trabajadorId: 'T1', loteId: 'L1', centroCostoId: 'CC1' }),
      jaba({ trabajadorId: 'T1', anulada: true }),
      ...jabas(10, { trabajadorId: 'T2', loteId: 'L2', fundoId: 'F2', centroCostoId: 'CC2' }),
      // Carla: 45 jabas el día 5 y 30 el día 6 (meta diaria 40)
      ...jabas(45, { trabajadorId: 'T3', loteId: 'L1', centroCostoId: 'CC1' }),
      ...jabas(30, { trabajadorId: 'T3', loteId: 'L1', centroCostoId: 'CC1', fecha: '2026-12-06' }),
    ],
    horas: [
      horas('T1', '2026-12-05', 480),
      horas('T2', '2026-12-05', 480),
      horas('T3', '2026-12-05', 480),
      horas('T3', '2026-12-06', 240),
    ],
    parametros,
    pesoPromedioKg: 4.5,
  })

  it('una fila por trabajador con actividad, ordenada por nombre', () => {
    expect(resultado.filas.map((f) => f.nombre)).toEqual(['Ana', 'Beto', 'Carla'])
  })

  it('destajo ignora las jabas anuladas', () => {
    const fila = resultado.filas.find((f) => f.trabajadorId === 'T1')
    expect(fila).toMatchObject({ jabas: 50, kg: 225, minutos: 480, dias: 1, monto: 7500 })
  })

  it('jornal paga por horas', () => {
    expect(resultado.filas.find((f) => f.trabajadorId === 'T2')?.monto).toBe(8000)
  })

  it('mixto aplica la meta por día, no sobre el total del período', () => {
    // Día 5: 8 h (8000) + 5 jabas sobre meta (250). Día 6: 4 h (4000), sin bono.
    // Si se aplicara sobre el total (75 jabas, meta 40) el bono sería 35 × 50 = 1750.
    const fila = resultado.filas.find((f) => f.trabajadorId === 'T3')
    expect(fila).toMatchObject({ jabas: 75, minutos: 720, dias: 2, monto: 12250 })
  })

  it('totales y resúmenes por fundo, lote y centro de costo', () => {
    expect(resultado.totalJabas).toBe(135)
    expect(resultado.totalKg).toBe(607.5)
    expect(resultado.totalMonto).toBe(7500 + 8000 + 12250)
    expect(resultado.porLote).toEqual([
      { id: 'L1', jabas: 125, kg: 562.5, trabajadores: 2 },
      { id: 'L2', jabas: 10, kg: 45, trabajadores: 1 },
    ])
    expect(resultado.porFundo.map((f) => [f.id, f.jabas])).toEqual([
      ['F1', 125],
      ['F2', 10],
    ])
    expect(resultado.porCentroCosto.map((f) => [f.id, f.jabas])).toEqual([
      ['CC1', 125],
      ['CC2', 10],
    ])
  })

  it('avisa los días con jabas pero sin horas', () => {
    const r = calcularPreplanilla({
      trabajadores: [carla],
      jabas: jabas(45, { trabajadorId: 'T3' }),
      horas: [],
      parametros,
      pesoPromedioKg: 4.5,
    })
    // Sin horas, el mixto solo paga el bono: queda marcado para revisar.
    expect(r.filas[0]).toMatchObject({ monto: 250, diasSinHoras: 1 })
  })
})
