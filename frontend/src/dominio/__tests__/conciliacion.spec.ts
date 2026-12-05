import { describe, expect, it } from 'vitest'
import { conciliar, conciliarLote } from '../conciliacion'
import type { ParteDiario } from '../tipos'
import { jaba, jabas } from './fixtures'

function parte(
  parcial: Partial<ParteDiario> & Pick<ParteDiario, 'loteId' | 'jabasEstimadas'>,
): ParteDiario {
  return {
    fecha: '2026-12-05',
    centroCostoId: 'CC1',
    personas: 10,
    encargadoId: 'U-CAMPO',
    ...parcial,
  }
}

describe('conciliación de un lote', () => {
  it('OK dentro de la tolerancia, incluido el borde exacto', () => {
    expect(conciliarLote(100, 104, 5)).toEqual({ diferenciaPorcentaje: 4, estado: 'ok' })
    expect(conciliarLote(100, 105, 5)).toEqual({ diferenciaPorcentaje: 5, estado: 'ok' })
    expect(conciliarLote(100, 95, 5)).toEqual({ diferenciaPorcentaje: -5, estado: 'ok' })
  })

  it('Revisar fuera de la tolerancia, por exceso o por defecto', () => {
    expect(conciliarLote(100, 106, 5).estado).toBe('revisar')
    expect(conciliarLote(100, 94, 5).estado).toBe('revisar')
  })

  it('no sufre errores de coma flotante en el borde', () => {
    // 3 / 60 = 5 % exacto: debe ser OK
    expect(conciliarLote(60, 63, 5).estado).toBe('ok')
  })

  it('tolerancia 0 exige coincidencia exacta', () => {
    expect(conciliarLote(50, 50, 0).estado).toBe('ok')
    expect(conciliarLote(50, 51, 0).estado).toBe('revisar')
  })

  it('casos borde: sin parte, estimado cero, parte sin marcajes', () => {
    expect(conciliarLote(null, 30, 5)).toEqual({ diferenciaPorcentaje: null, estado: 'sin-parte' })
    expect(conciliarLote(0, 0, 5)).toEqual({ diferenciaPorcentaje: null, estado: 'ok' })
    expect(conciliarLote(0, 3, 5)).toEqual({ diferenciaPorcentaje: null, estado: 'revisar' })
    expect(conciliarLote(40, 0, 5)).toEqual({ diferenciaPorcentaje: -100, estado: 'revisar' })
  })

  it('rechaza tolerancias negativas', () => {
    expect(() => conciliarLote(10, 10, -1)).toThrow(RangeError)
  })
})

describe('conciliación del día', () => {
  it('cruza partes y jabas por fecha y lote, sin contar las anuladas', () => {
    const marcadas = [
      ...jabas(20, { trabajadorId: 'T1', loteId: 'L1' }),
      jaba({ trabajadorId: 'T1', loteId: 'L1', anulada: true }),
      ...jabas(5, { trabajadorId: 'T2', loteId: 'L3' }),
    ]
    const filas = conciliar(
      [parte({ loteId: 'L1', jabasEstimadas: 20 }), parte({ loteId: 'L2', jabasEstimadas: 15 })],
      marcadas,
      5,
    )
    expect(filas.map((f) => [f.loteId, f.jabasEstimadas, f.jabasMarcadas, f.estado])).toEqual([
      ['L1', 20, 20, 'ok'],
      ['L2', 15, 0, 'revisar'],
      ['L3', null, 5, 'sin-parte'],
    ])
  })

  it('suma varios partes del mismo lote y día', () => {
    const filas = conciliar(
      [parte({ loteId: 'L1', jabasEstimadas: 10 }), parte({ loteId: 'L1', jabasEstimadas: 10 })],
      jabas(20, { trabajadorId: 'T1', loteId: 'L1' }),
      5,
    )
    expect(filas).toHaveLength(1)
    expect(filas[0]).toMatchObject({ jabasEstimadas: 20, jabasMarcadas: 20, estado: 'ok' })
  })

  it('separa fechas distintas del mismo lote', () => {
    const filas = conciliar(
      [parte({ loteId: 'L1', jabasEstimadas: 3 })],
      jabas(3, { trabajadorId: 'T1', loteId: 'L1', fecha: '2026-12-06' }),
      5,
    )
    expect(filas.map((f) => [f.fecha, f.estado])).toEqual([
      ['2026-12-05', 'revisar'],
      ['2026-12-06', 'sin-parte'],
    ])
  })
})
