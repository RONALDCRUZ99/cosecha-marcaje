import { describe, expect, it } from 'vitest'
import { bonoPorJabaSobreMeta, calcularPagoDia, pagoPorTiempo, type ReglaBono } from '../pago'
import { parametros } from './fixtures'

describe('pago por día', () => {
  it('destajo: jabas × tarifa por jaba, sin importar las horas', () => {
    expect(calcularPagoDia('destajo', { jabas: 50, minutos: 0 }, parametros)).toBe(7500)
    expect(calcularPagoDia('destajo', { jabas: 50, minutos: 480 }, parametros)).toBe(7500)
  })

  it('jornal: horas × tarifa por hora, sin importar las jabas', () => {
    expect(calcularPagoDia('jornal', { jabas: 0, minutos: 480 }, parametros)).toBe(8000)
    expect(calcularPagoDia('jornal', { jabas: 99, minutos: 450 }, parametros)).toBe(7500)
  })

  it('mixto: jornal + bono por cada jaba sobre la meta', () => {
    // 8 h = S/ 80 ; 45 jabas con meta 40 → 5 × S/ 0.50 = S/ 2.50
    expect(calcularPagoDia('mixto', { jabas: 45, minutos: 480 }, parametros)).toBe(8250)
  })

  it('mixto: sin bono si no alcanza o justo iguala la meta', () => {
    expect(calcularPagoDia('mixto', { jabas: 30, minutos: 480 }, parametros)).toBe(8000)
    expect(calcularPagoDia('mixto', { jabas: 40, minutos: 480 }, parametros)).toBe(8000)
  })

  it('mixto: acepta otra regla de bono (p. ej. por tramos)', () => {
    const porTramos: ReglaBono = (jabas) => (jabas >= 60 ? 1000 : jabas >= 50 ? 500 : 0)
    expect(calcularPagoDia('mixto', { jabas: 55, minutos: 480 }, parametros, porTramos)).toBe(8500)
  })

  it('redondea al céntimo el pago por minutos', () => {
    // 1 minuto a S/ 10.00 la hora = 16.67 céntimos → 17
    expect(pagoPorTiempo(1, 1000)).toBe(17)
    expect(pagoPorTiempo(0, 1000)).toBe(0)
  })

  it('el bono por defecto nunca es negativo', () => {
    expect(bonoPorJabaSobreMeta(0, parametros)).toBe(0)
  })

  it('rechaza jabas o minutos negativos o con decimales', () => {
    expect(() => calcularPagoDia('destajo', { jabas: -1, minutos: 0 }, parametros)).toThrow(
      RangeError,
    )
    expect(() => calcularPagoDia('destajo', { jabas: 1.5, minutos: 0 }, parametros)).toThrow(
      RangeError,
    )
    expect(() => calcularPagoDia('jornal', { jabas: 0, minutos: -10 }, parametros)).toThrow(
      RangeError,
    )
  })
})
