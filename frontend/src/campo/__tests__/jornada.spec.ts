import { describe, expect, it } from 'vitest'
import type { Jaba } from '@compartido/tipos'
import {
  alDia,
  aplicarResultado,
  conHoras,
  conJaba,
  cuentaPendiente,
  deshacerJaba,
  esperaReintento,
  jabasDe,
  jornadaNueva,
  siguienteLote,
  type Jornada,
} from '../jornada'

function jaba(id: string, sku: string, trabajadorId = 'T001'): Jaba {
  return {
    id,
    sku,
    trabajadorId,
    fecha: '2026-12-07',
    fechaHora: '2026-12-07T08:00:00',
    fundoId: 'F1',
    loteId: 'L-101',
    centroCostoId: 'CC-101',
    actividadId: 'ACT-COSECHA',
    laborId: 'LAB-RECOLECCION',
    usuarioId: 'U-CAMPO',
    dispositivo: 'web-1',
    origen: 'qr',
    anulada: false,
  }
}

function conDos(): Jornada {
  let j = jornadaNueva('2026-12-07')
  j = conJaba(j, jaba('a', 'J-000001'))
  j = conJaba(j, jaba('b', 'J-000002'))
  j = { ...j, marcaje: { ...j.marcaje, skus: { 'J-000001': 'T001', 'J-000002': 'T001' } } }
  return j
}

const sinRechazos = (idLote: string) => ({
  idLote,
  duplicado: false,
  aceptadas: { jabas: 2, horas: 0, partes: 0, anulaciones: 0, eventos: 0 },
  repetidas: 0,
  rechazos: [],
})

describe('jornada en el dispositivo', () => {
  it('arma un lote con lo pendiente y, si no hubo respuesta, reenvía el mismo', () => {
    const primero = siguienteLote(conDos(), 'L1', 'web-1')
    expect(primero?.lote.jabas.map((x) => x.id)).toEqual(['a', 'b'])
    expect(cuentaPendiente(primero!.jornada)).toBe(2)

    // Se cayó la señal: el siguiente intento manda el MISMO lote aunque pidamos otro id.
    const reintento = siguienteLote(primero!.jornada, 'L2', 'web-1')
    expect(reintento?.lote).toBe(primero?.lote)
  })

  it('la respuesta marca lo enviado y lo rechazado; lo nuevo va en el lote siguiente', () => {
    const { jornada } = siguienteLote(conDos(), 'L1', 'web-1')!
    const conNueva = conJaba(jornada, jaba('c', 'J-000003'))
    const tras = aplicarResultado(
      conNueva,
      { ...sinRechazos('L1'), rechazos: [{ tipo: 'jaba', id: 'b', motivo: 'sku-ya-registrado' }] },
      '2026-12-07T09:00:00',
    )
    expect(tras.jabas.map((x) => x.envio.estado)).toEqual(['enviada', 'rechazada', 'pendiente'])
    expect(tras.envioEnCurso).toBeNull()
    expect(tras.ultimoEnvio?.ok).toBe(false)
    expect(siguienteLote(tras, 'L2', 'web-1')?.lote.jabas.map((x) => x.id)).toEqual(['c'])
  })

  it('deshacer quita una jaba no enviada y anula con motivo una ya enviada', () => {
    const local = deshacerJaba(conDos(), 'b', 'Deshecha en campo')
    expect(local.jabas.map((x) => x.id)).toEqual(['a'])
    expect(local.marcaje.skus['J-000002']).toBeUndefined()

    const { jornada } = siguienteLote(conDos(), 'L1', 'web-1')!
    const enviada = aplicarResultado(jornada, sinRechazos('L1'), 'x')
    const anulada = deshacerJaba(enviada, 'b', 'Deshecha en campo')
    expect(anulada.jabas.find((x) => x.id === 'b')?.anulada).toBe(true)
    expect(anulada.anulaciones).toEqual([
      { jabaId: 'b', motivo: 'Deshecha en campo', envio: { estado: 'pendiente' } },
    ])
    expect(jabasDe(anulada, 'T001')).toBe(1)
  })

  it('las horas de un trabajador se reemplazan y vuelven a quedar pendientes', () => {
    let j = conHoras(jornadaNueva('2026-12-07'), {
      trabajadorId: 'T001',
      fecha: '2026-12-07',
      ingreso: '06:00',
      salida: '14:00',
      minutos: 480,
    })
    j = { ...j, horas: j.horas.map((h) => ({ ...h, envio: { estado: 'enviada' as const } })) }
    j = conHoras(j, {
      trabajadorId: 'T001',
      fecha: '2026-12-07',
      ingreso: '06:00',
      salida: '15:00',
      minutos: 540,
    })
    expect(j.horas).toHaveLength(1)
    expect(j.horas[0]?.envio.estado).toBe('pendiente')
  })

  it('otro día empieza de cero pero conserva lo que no llegó al servidor', () => {
    const { jornada } = siguienteLote(conDos(), 'L1', 'web-1')!
    const manana = alDia(jornada, '2026-12-08')
    expect(manana.fecha).toBe('2026-12-08')
    expect(manana.contexto).toBeNull()
    expect(manana.marcaje.skus).toEqual({})
    expect(manana.jabas).toHaveLength(2)
    expect(manana.envioEnCurso?.idLote).toBe('L1')
  })

  it('espera más entre reintentos, hasta 5 minutos', () => {
    expect([1, 2, 3, 10].map(esperaReintento)).toEqual([15_000, 30_000, 60_000, 300_000])
  })
})
