import { describe, expect, it } from 'vitest'
import { aCentimos, aSoles, formatearSoles } from '../dinero'

describe('dinero', () => {
  it('convierte soles a céntimos enteros sin error de coma flotante', () => {
    expect(aCentimos(0.1 + 0.2)).toBe(30)
    expect(aCentimos(1.005)).toBe(101)
    expect(aCentimos(125.5)).toBe(12550)
  })

  it('redondea medio céntimo alejándose de cero, también en negativos', () => {
    expect(aCentimos(2.675)).toBe(268)
    expect(aCentimos(-1.005)).toBe(-101)
    expect(aCentimos(-0.001)).toBe(0)
  })

  it('rechaza montos no numéricos', () => {
    expect(() => aCentimos(Number.NaN)).toThrow(RangeError)
    expect(() => aCentimos(Infinity)).toThrow(RangeError)
  })

  it('convierte céntimos a soles', () => {
    expect(aSoles(12550)).toBe(125.5)
  })

  it('formatea en soles con dos decimales', () => {
    const texto = formatearSoles(12550)
    expect(texto).toContain('S/')
    expect(texto).toContain('125.50')
  })
})
