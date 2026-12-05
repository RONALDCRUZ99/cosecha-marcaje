import { describe, expect, it } from 'vitest'
import {
  compararEsquemas,
  esCambioRelevante,
  esquemaDesdeJsonSchema,
  huellaEsquema,
  inferirEsquema,
} from '../mapeo/esquema'
import { escribirFecha, leerFecha } from '../mapeo/fechas'
import { dividirLista, escribirRuta, leerRuta } from '../mapeo/rutas'

describe('rutas', () => {
  it('lee y escribe rutas con puntos, creando objetos intermedios', () => {
    const obj: Record<string, unknown> = {}
    escribirRuta(obj, 'a.b.c', 1)
    expect(obj).toEqual({ a: { b: { c: 1 } } })
    expect(leerRuta(obj, 'a.b.c')).toBe(1)
    expect(leerRuta(obj, 'a.x.c')).toBeUndefined()
    expect(leerRuta('texto', 'a')).toBeUndefined()
  })

  it('no permite rutas que toquen el prototipo', () => {
    expect(() => escribirRuta({}, '__proto__.x', 1)).toThrow('inválida')
    expect(() => leerRuta({}, 'a..b')).toThrow('inválida')
    expect(leerRuta({}, 'toString')).toBeUndefined()
  })

  it('divide rutas de lista y admite un solo nivel', () => {
    expect(dividirLista('Detalle[].Fecha')).toEqual({ lista: 'Detalle', resto: 'Fecha' })
    expect(dividirLista('Nombre')).toBeUndefined()
    expect(() => dividirLista('A[].B[].C')).toThrow('un nivel')
  })
})

describe('fechas', () => {
  it('lee y escribe en varios formatos', () => {
    const partes = leerFecha('05/12/2026', 'DD/MM/AAAA')
    expect(partes).toEqual({ dia: 5, mes: 12, anio: 2026 })
    expect(escribirFecha(partes!, 'AAAA-MM-DD')).toBe('2026-12-05')
    expect(escribirFecha(partes!, 'AAAAMMDD')).toBe('20261205')
    expect(leerFecha('12/05/2026', 'MM/DD/AAAA')).toEqual({ dia: 5, mes: 12, anio: 2026 })
  })

  it('rechaza fechas que no existen', () => {
    expect(leerFecha('30/02/2026', 'DD/MM/AAAA')).toBeUndefined()
    expect(leerFecha('2026-13-01', 'AAAA-MM-DD')).toBeUndefined()
    expect(leerFecha('2028-02-29', 'AAAA-MM-DD')).toBeDefined() // bisiesto
  })
})

describe('inferir esquema desde ejemplos', () => {
  const registros = [
    {
      Codigo: 'T001',
      Doc: '40000001',
      Jabas: 10,
      Horas: 7.5,
      Activo: true,
      Ingreso: '15/03/2024',
      Alta: '2024-03-15',
      Marca: '2026-12-05T08:00:00Z',
      Notas: null,
      CentrosCosto: ['CC-1'],
      Ubicacion: { Fundo: 'F1' },
      Detalle: [{ Sku: 'J-1', Peso: 8 }],
    },
    {
      Codigo: 'T002',
      Doc: '40000002',
      Jabas: 12,
      Horas: 8,
      Activo: false,
      Ingreso: '01/01/2020',
      Alta: '2020-01-01',
      Marca: '2026-12-05T09:00:00Z',
      Notas: 'ok',
      CentrosCosto: [],
      Ubicacion: { Fundo: 'F2' },
      Detalle: [{ Sku: 'J-2', Peso: 8.5 }, { Sku: 'J-3' }],
    },
  ]
  const esquema = inferirEsquema(registros)
  const campo = (ruta: string) => esquema.campos.find((c) => c.ruta === ruta)

  it('deduce tipos básicos y conserva los documentos como texto', () => {
    expect(campo('Codigo')).toMatchObject({ tipo: 'texto', obligatorio: true, ejemplo: 'T001' })
    expect(campo('Doc')?.tipo).toBe('texto')
    expect(campo('Jabas')?.tipo).toBe('entero')
    expect(campo('Horas')?.tipo).toBe('decimal') // 7.5 y 8 → decimal
    expect(campo('Activo')?.tipo).toBe('booleano')
  })

  it('reconoce fechas y su formato', () => {
    expect(campo('Ingreso')).toMatchObject({ tipo: 'fecha', formato: 'DD/MM/AAAA' })
    expect(campo('Alta')).toMatchObject({ tipo: 'fecha', formato: 'AAAA-MM-DD' })
    expect(campo('Marca')?.tipo).toBe('fechaHora')
  })

  it('marca anulables y no obligatorios', () => {
    expect(campo('Notas')).toMatchObject({ tipo: 'texto', anulable: true, obligatorio: false })
  })

  it('describe objetos anidados y listas', () => {
    expect(campo('Ubicacion')?.tipo).toBe('objeto')
    expect(campo('Ubicacion.Fundo')?.tipo).toBe('texto')
    expect(campo('CentrosCosto')).toMatchObject({ tipo: 'lista', tipoElemento: 'texto' })
    expect(campo('Detalle')).toMatchObject({ tipo: 'lista', tipoElemento: 'objeto' })
    expect(campo('Detalle[].Sku')).toMatchObject({ tipo: 'texto', obligatorio: true })
    // Peso falta en un elemento de la lista: no es obligatorio.
    expect(campo('Detalle[].Peso')).toMatchObject({ tipo: 'decimal', obligatorio: false })
  })

  it('un campo ausente en algunos registros no es obligatorio', () => {
    const e = inferirEsquema([{ a: 1, b: 2 }, { a: 3 }])
    expect(e.campos.find((c) => c.ruta === 'b')?.obligatorio).toBe(false)
  })
})

describe('esquema desde JSON Schema', () => {
  const esquema = esquemaDesdeJsonSchema({
    type: 'object',
    required: ['Id', 'Detalle'],
    properties: {
      Id: { type: 'string' },
      Fecha: { type: 'string', format: 'date' },
      Notas: { type: ['string', 'null'] },
      Detalle: {
        type: 'array',
        items: {
          type: 'object',
          required: ['Jabas'],
          properties: {
            Jabas: { type: 'integer' },
            Importe: { type: 'number', multipleOf: 0.01 },
          },
        },
      },
    },
  })
  const campo = (ruta: string) => esquema.campos.find((c) => c.ruta === ruta)

  it('traduce tipos, formatos, obligatorios y decimales', () => {
    expect(campo('Id')).toMatchObject({ tipo: 'texto', obligatorio: true })
    expect(campo('Fecha')).toMatchObject({
      tipo: 'fecha',
      formato: 'AAAA-MM-DD',
      obligatorio: false,
    })
    expect(campo('Notas')).toMatchObject({ tipo: 'texto', anulable: true })
    expect(campo('Detalle')).toMatchObject({ tipo: 'lista', tipoElemento: 'objeto' })
    expect(campo('Detalle[].Jabas')).toMatchObject({ tipo: 'entero', obligatorio: true })
    expect(campo('Detalle[].Importe')).toMatchObject({ tipo: 'decimal', decimales: 2 })
  })
})

describe('huella y comparación de esquemas', () => {
  const base = inferirEsquema([{ Codigo: 'T1', Jabas: 3, Fecha: '05/12/2026' }])

  it('la huella depende de la forma, no de los valores ni del orden', () => {
    const otrosValores = inferirEsquema([{ Fecha: '01/01/2020', Jabas: 99, Codigo: 'X' }])
    expect(huellaEsquema(otrosValores)).toBe(huellaEsquema(base))
    expect(huellaEsquema(base)).toMatch(/^[0-9a-f]{16}$/)
  })

  it('detecta campos agregados, eliminados y cambios de tipo o formato', () => {
    const nuevo = inferirEsquema([{ Codigo: 'T1', Jabas: '3', Fecha: '2026-12-05', Turno: 'M' }])
    const cmp = compararEsquemas(base, nuevo)
    expect(cmp.iguales).toBe(false)
    expect(cmp.agregados).toEqual(['Turno'])
    expect(cmp.eliminados).toEqual([])
    expect(cmp.cambiados.map((c) => c.ruta).sort()).toEqual(['Fecha', 'Jabas'])
    expect(huellaEsquema(nuevo)).not.toBe(huellaEsquema(base))

    const sinFecha = inferirEsquema([{ Codigo: 'T1', Jabas: 3 }])
    expect(compararEsquemas(base, sinFecha).eliminados).toEqual(['Fecha'])
    expect(compararEsquemas(base, base).iguales).toBe(true)
  })
})

describe('cambios relevantes', () => {
  it('ignora campos vacíos en la muestra y el vaivén entero/decimal', () => {
    const antes = inferirEsquema([{ Notas: 'x', Horas: 7.5, Fecha: '05/12/2026' }])
    const despues = inferirEsquema([{ Notas: null, Horas: 8, Fecha: '2026-12-05' }])
    const relevantes = compararEsquemas(antes, despues).cambiados.filter(esCambioRelevante)
    expect(relevantes.map((c) => c.ruta)).toEqual(['Fecha'])
  })
})
