import { describe, expect, it } from 'vitest'
import { DetectorTeclado } from '../detectorTeclado'

/** Teclea `texto` con `ms` entre teclas, empezando en `t0`; devuelve el resultado del Enter. */
function teclear(d: DetectorTeclado, texto: string, ms: number, t0 = 1000, fin = 'Enter') {
  let t = t0
  for (const c of texto) {
    d.tecla(c, t)
    t += ms
  }
  return d.tecla(fin, t)
}

describe('detector de escáner tipo teclado', () => {
  it('reconoce una ráfaga rápida terminada en Enter', () => {
    expect(teclear(new DetectorTeclado(), 'J-900001', 8)).toBe('J-900001')
  })

  it('ignora a una persona que teclea despacio', () => {
    expect(teclear(new DetectorTeclado(), 'J-900001', 180)).toBeNull()
  })

  it('una pausa larga descarta lo anterior y empieza otro código', () => {
    const d = new DetectorTeclado()
    d.tecla('x', 0)
    d.tecla('y', 10)
    expect(teclear(d, '47118711', 6, 5000)).toBe('47118711')
  })

  it('acepta Tab como terminador e ignora teclas especiales', () => {
    const d = new DetectorTeclado()
    d.tecla('Shift', 990)
    expect(teclear(d, 'J-900002', 5, 1000, 'Tab')).toBe('J-900002')
  })

  it('no entrega códigos demasiado cortos', () => {
    expect(teclear(new DetectorTeclado(), 'ab', 5)).toBeNull()
  })
})
