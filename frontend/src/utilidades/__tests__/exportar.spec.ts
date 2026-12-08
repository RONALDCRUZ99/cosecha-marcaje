import { describe, expect, it } from 'vitest'
import { aCsv } from '../exportar'
import { fecha, fechaHora, horas, kg, porcentaje } from '../formato'

describe('exportar a CSV', () => {
  it('usa «;» como separador, escapa comillas y respeta la fila de totales', () => {
    const csv = aCsv({
      nombre: 'x',
      titulo: 'X',
      columnas: [
        { titulo: 'Trabajador', valor: (f: { n: string; j: number }) => f.n },
        { titulo: 'Jabas', valor: (f) => f.j, numero: true },
      ],
      filas: [
        { n: 'GARCÍA ROJAS, JORGE', j: 37 },
        { n: 'Dice "hola"; adiós', j: 2 },
      ],
      totales: ['Total', 39],
    })
    expect(csv.split('\r\n')).toEqual([
      'Trabajador;Jabas',
      'GARCÍA ROJAS, JORGE;37',
      '"Dice ""hola""; adiós";2',
      'Total;39',
    ])
  })
})

describe('formatos de pantalla', () => {
  it('fechas, horas, kilos y porcentajes', () => {
    expect(fecha('2026-12-05')).toBe('05/12/2026')
    expect(horas(450)).toBe('7:30 h')
    expect(kg(318.75)).toMatch(/^318[.,]8 kg$/)
    expect(porcentaje(4.5)).toMatch(/^\+4[.,]5 %$/)
    expect(porcentaje(null)).toBe('—')
  })
})

describe('fecha y hora local', () => {
  it('usa el día local, no el de UTC (de noche no salta al día siguiente)', () => {
    // 21:37 en hora local: en Lima (UTC-5) ya es el día siguiente en UTC.
    const local = new Date(2026, 11, 7, 21, 37)
    expect(fechaHora(local.toISOString())).toBe('07/12/2026 21:37')
  })
})
