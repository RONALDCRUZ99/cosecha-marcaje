import { describe, expect, it } from 'vitest'
import { aMinutosDelDia, formatearDuracion, minutosTrabajados } from '../horas'

describe('horas trabajadas', () => {
  it('calcula minutos entre ingreso y salida', () => {
    expect(minutosTrabajados('06:00', '14:30')).toBe(510)
    expect(minutosTrabajados('07:15', '07:15')).toBe(0)
  })

  it('entiende el cruce de medianoche', () => {
    expect(minutosTrabajados('22:00', '06:00')).toBe(480)
  })

  it('rechaza horas mal escritas', () => {
    expect(() => aMinutosDelDia('7:00')).toThrow(RangeError)
    expect(() => aMinutosDelDia('24:00')).toThrow(RangeError)
    expect(() => aMinutosDelDia('12:60')).toThrow(RangeError)
  })

  it('formatea la duración como H:MM', () => {
    expect(formatearDuracion(450)).toBe('7:30')
    expect(formatearDuracion(5)).toBe('0:05')
  })
})
