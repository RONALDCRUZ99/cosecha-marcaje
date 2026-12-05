import { calcularPreplanilla } from '@compartido/preplanilla'
import { conciliar } from '@compartido/conciliacion'
import { describe, expect, it } from 'vitest'
import { fechasHasta, generarDatosDemo } from '../datos/generador'

const opciones = { semilla: 2026, fechaFin: '2026-12-05' }

describe('generador de datos sintéticos', () => {
  const datos = generarDatosDemo(opciones)

  it('es reproducible: la misma semilla da los mismos datos', () => {
    expect(generarDatosDemo(opciones)).toEqual(datos)
    expect(generarDatosDemo({ ...opciones, semilla: 7 }).trabajadores).not.toEqual(
      datos.trabajadores,
    )
  })

  it('genera la estructura esperada', () => {
    expect(datos.fundos).toHaveLength(2)
    expect(datos.lotes).toHaveLength(6)
    expect(datos.trabajadores).toHaveLength(40)
    expect(datos.actividades.filter((a) => a.habilitada).map((a) => a.id)).toEqual(['ACT-COSECHA'])
    // Un lote con dos centros de costo, para poder elegir en el APK.
    expect(datos.lotes.find((l) => l.id === 'L-102')?.centroCostoIds).toHaveLength(2)
  })

  it('incluye trabajadores no activos para mostrar el filtrado', () => {
    const porEstado = (e: string) => datos.trabajadores.filter((t) => t.estado === e).length
    expect(porEstado('activo')).toBe(34)
    expect(porEstado('cesado')).toBe(3)
    expect(porEstado('vacaciones')).toBe(3)
  })

  it('documentos de 8 dígitos y únicos', () => {
    const documentos = datos.trabajadores.map((t) => t.identificador)
    expect(new Set(documentos).size).toBe(documentos.length)
    expect(documentos.every((d) => /^\d{8}$/.test(d))).toBe(true)
  })

  it('las jabas tienen SKU único, con el formato configurado, y solo de activos', () => {
    const skus = datos.jabas.map((j) => j.sku)
    expect(new Set(skus).size).toBe(skus.length)
    const patron = new RegExp(datos.configuracion.lectura.patronSku)
    expect(skus.every((s) => patron.test(s))).toBe(true)
    const activos = new Set(
      datos.trabajadores.filter((t) => t.estado === 'activo').map((t) => t.id),
    )
    expect(datos.jabas.every((j) => activos.has(j.trabajadorId))).toBe(true)
  })

  it('cada jaba lleva un contexto de labor coherente con los catálogos', () => {
    const lotes = new Map(datos.lotes.map((l) => [l.id, l]))
    for (const j of datos.jabas) {
      const lote = lotes.get(j.loteId)
      expect(lote?.fundoId).toBe(j.fundoId)
      expect(lote?.centroCostoIds).toContain(j.centroCostoId)
    }
  })

  it('cubre los días pedidos', () => {
    expect([...new Set(datos.jabas.map((j) => j.fecha))].sort()).toEqual(
      fechasHasta('2026-12-05', 6),
    )
  })

  it('sirve para conciliar (con lotes OK y lotes a revisar) y armar la pre-planilla', () => {
    const filas = conciliar(datos.partes, datos.jabas, datos.configuracion.toleranciaConciliacion)
    const estados = new Set(filas.map((f) => f.estado))
    expect(estados.has('ok')).toBe(true)
    expect(estados.has('revisar')).toBe(true)

    const pre = calcularPreplanilla({
      trabajadores: datos.trabajadores,
      jabas: datos.jabas,
      horas: datos.horas,
      parametros: datos.configuracion.parametrosPago,
      pesoPromedioKg: datos.configuracion.pesoPromedioKg,
    })
    expect(pre.filas.length).toBeGreaterThan(30)
    expect(pre.totalMonto).toBeGreaterThan(0)
    expect(pre.filas.every((f) => f.diasSinHoras === 0)).toBe(true)
  })
})

describe('fechasHasta', () => {
  it('devuelve días consecutivos terminando en la fecha indicada, cruzando meses', () => {
    expect(fechasHasta('2026-03-02', 3)).toEqual(['2026-02-28', '2026-03-01', '2026-03-02'])
  })

  it('rechaza fechas inválidas', () => {
    expect(() => fechasHasta('no-es-fecha', 2)).toThrow(RangeError)
  })
})
