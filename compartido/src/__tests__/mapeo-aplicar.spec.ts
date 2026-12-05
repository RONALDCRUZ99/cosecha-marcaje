import { describe, expect, it } from 'vitest'
import { aplicarPerfil, validarPerfil } from '../mapeo/aplicar'
import { ESQUEMA_TRABAJADOR } from '../mapeo/canonico'
import { esquemaDesdeJsonSchema, inferirEsquema } from '../mapeo/esquema'
import { sugerirRelaciones, palabras } from '../mapeo/sugerir'
import { aplicarTransformacion, evaluarRelacion, validarTipo } from '../mapeo/transformar'
import type { Relacion } from '../mapeo/tipos'

// Un registro tal como lo devuelve una API de planilla "ajena".
const persona = {
  IdCodigoTrabajador: 'T001',
  TipoDocumento: 'DNI',
  NroDocumento: '40000001',
  ApellidosNombres: 'QUISPE FLORES, ANA',
  EstadoLaboral: 'A',
  CodPlanilla: 'OBR',
  ModalidadPago: 'DESTAJO',
  CodActividadHabitual: 'ACT-COSECHA',
  FechaIngreso: '15/03/2024',
}
const esquemaPlanilla = inferirEsquema([persona])

const relacionesTrabajador: Relacion[] = [
  { destino: 'id', origen: 'IdCodigoTrabajador' },
  { destino: 'identificador', origen: 'NroDocumento' },
  { destino: 'nombre', origen: 'ApellidosNombres' },
  {
    destino: 'estado',
    origen: 'EstadoLaboral',
    equivalencias: [
      { origen: 'A', destino: 'activo' },
      { origen: 'C', destino: 'cesado' },
      { origen: 'V', destino: 'vacaciones' },
    ],
  },
  { destino: 'tipoPlanillaId', origen: 'CodPlanilla' },
  { destino: 'tipoPago', origen: 'ModalidadPago', transformaciones: [{ tipo: 'minusculas' }] },
  { destino: 'actividadHabitualId', origen: 'CodActividadHabitual' },
  {
    destino: 'fechaIngreso',
    origen: 'FechaIngreso',
    transformaciones: [{ tipo: 'fecha', desde: 'DD/MM/AAAA', hacia: 'AAAA-MM-DD' }],
  },
]
const perfilTrabajador = {
  relaciones: relacionesTrabajador,
  esquemaOrigen: esquemaPlanilla,
  esquemaDestino: ESQUEMA_TRABAJADOR,
}

describe('aplicar un perfil (entrada: planilla → trabajador)', () => {
  it('homologa campos, valores, mayúsculas y fechas', () => {
    expect(aplicarPerfil(perfilTrabajador, persona)).toEqual({
      valor: {
        id: 'T001',
        identificador: '40000001',
        nombre: 'QUISPE FLORES, ANA',
        estado: 'activo',
        tipoPlanillaId: 'OBR',
        tipoPago: 'destajo',
        actividadHabitualId: 'ACT-COSECHA',
        fechaIngreso: '2024-03-15',
      },
      errores: [],
    })
  })

  it('reporta valores sin equivalencia, fechas inválidas y obligatorios vacíos', () => {
    const { errores } = aplicarPerfil(perfilTrabajador, {
      ...persona,
      EstadoLaboral: 'X',
      FechaIngreso: '31/02/2024',
      NroDocumento: '  ',
    })
    expect(errores.map((e) => e.campo).sort()).toEqual(['estado', 'fechaIngreso', 'identificador'])
    expect(errores.find((e) => e.campo === 'estado')?.mensaje).toContain('equivalencia')
  })

  it('usa el valor por defecto si el origen viene vacío', () => {
    const relaciones = relacionesTrabajador.map((r) =>
      r.destino === 'tipoPago' ? { ...r, porDefecto: 'JORNAL' } : r,
    )
    const { valor, errores } = aplicarPerfil(
      { ...perfilTrabajador, relaciones },
      { ...persona, ModalidadPago: null },
    )
    expect(errores).toEqual([])
    expect(valor.tipoPago).toBe('jornal')
  })

  it('los opcionales vacíos no generan error', () => {
    const { valor, errores } = aplicarPerfil(perfilTrabajador, {
      ...persona,
      FechaIngreso: undefined,
    })
    expect(errores).toEqual([])
    expect(valor).not.toHaveProperty('fechaIngreso')
  })
})

describe('aplicar un perfil (salida con lista: paquete → ERP)', () => {
  const paquete = {
    id: 'ENV-1',
    fecha: '2026-12-05',
    detalle: [
      { trabajadorId: 'T001', jabas: 42, minutos: 450, monto: 5040 },
      { trabajadorId: 'T002', jabas: 30, minutos: 480, monto: 3600 },
    ],
  }
  const esquemaErp = esquemaDesdeJsonSchema({
    type: 'object',
    required: ['IdLoteEnvio', 'FechaProceso', 'CodEmpresa', 'Detalle'],
    properties: {
      IdLoteEnvio: { type: 'string' },
      FechaProceso: { type: 'string', format: 'date' },
      CodEmpresa: { type: 'string' },
      Detalle: {
        type: 'array',
        items: {
          type: 'object',
          required: ['IdCodigoTrabajador', 'CantidadJabas', 'HorasTrabajadas', 'ImporteBruto'],
          properties: {
            IdCodigoTrabajador: { type: 'string' },
            CantidadJabas: { type: 'integer' },
            HorasTrabajadas: { type: 'number', multipleOf: 0.01 },
            ImporteBruto: { type: 'number', multipleOf: 0.01 },
          },
        },
      },
    },
  })
  const perfil = {
    esquemaOrigen: inferirEsquema([paquete]),
    esquemaDestino: esquemaErp,
    relaciones: [
      { destino: 'IdLoteEnvio', origen: 'id' },
      { destino: 'FechaProceso', origen: 'fecha' },
      { destino: 'CodEmpresa', constante: 'E1' },
      { destino: 'Detalle[].IdCodigoTrabajador', origen: 'detalle[].trabajadorId' },
      { destino: 'Detalle[].CantidadJabas', origen: 'detalle[].jabas' },
      {
        destino: 'Detalle[].HorasTrabajadas',
        origen: 'detalle[].minutos',
        transformaciones: [{ tipo: 'minutosAHoras', decimales: 2 }],
      },
      {
        destino: 'Detalle[].ImporteBruto',
        origen: 'detalle[].monto',
        transformaciones: [{ tipo: 'centimosADecimal' }],
      },
    ] satisfies Relacion[],
  }

  it('arma cabecera + detalle con los tipos que el ERP espera', () => {
    expect(aplicarPerfil(perfil, paquete)).toEqual({
      valor: {
        IdLoteEnvio: 'ENV-1',
        FechaProceso: '2026-12-05',
        CodEmpresa: 'E1',
        Detalle: [
          {
            IdCodigoTrabajador: 'T001',
            CantidadJabas: 42,
            HorasTrabajadas: 7.5,
            ImporteBruto: 50.4,
          },
          { IdCodigoTrabajador: 'T002', CantidadJabas: 30, HorasTrabajadas: 8, ImporteBruto: 36 },
        ],
      },
      errores: [],
    })
    expect(validarPerfil(perfil).valido).toBe(true)
  })

  it('señala el índice exacto del elemento que falla', () => {
    const malo = {
      ...paquete,
      detalle: [paquete.detalle[0], { trabajadorId: 'T002', jabas: 2.5, minutos: 60, monto: 1 }],
    }
    const { errores } = aplicarPerfil(perfil, malo)
    expect(errores).toEqual([
      { campo: 'Detalle[1].CantidadJabas', mensaje: 'Debe ser un número entero', valor: 2.5 },
    ])
  })
})

describe('semáforo de relaciones', () => {
  const destino = ESQUEMA_TRABAJADOR
  const evaluar = (r: Relacion) => evaluarRelacion(r, esquemaPlanilla, destino)

  it('🟢 tipos iguales', () => {
    expect(evaluar({ destino: 'id', origen: 'IdCodigoTrabajador' }).estado).toBe('ok')
  })

  it('🟡 fecha en otro formato, con la transformación sugerida', () => {
    const e = evaluar({ destino: 'fechaIngreso', origen: 'FechaIngreso' })
    expect(e.estado).toBe('requiere-transformacion')
    expect(e.sugerencia).toEqual([{ tipo: 'fecha', desde: 'DD/MM/AAAA', hacia: 'AAAA-MM-DD' }])
  })

  it('🔴 tipos imposibles de convertir y campos que no existen', () => {
    const conLista = inferirEsquema([{ Lista: ['a'] }])
    expect(evaluarRelacion({ destino: 'nombre', origen: 'Lista' }, conLista, destino).estado).toBe(
      'incompatible',
    )
    expect(evaluar({ destino: 'inventado', origen: 'NroDocumento' }).estado).toBe(
      'campo-inexistente',
    )
    expect(evaluar({ destino: 'id', origen: 'NoExiste' }).estado).toBe('campo-inexistente')
  })

  it('las equivalencias y constantes definen el tipo resultante', () => {
    const conEquivalencia = evaluarRelacion(
      { destino: 'Activo', origen: 'Estado', equivalencias: [{ origen: 'A', destino: true }] },
      inferirEsquema([{ Estado: 'A' }]),
      inferirEsquema([{ Activo: true }]),
    )
    expect(conEquivalencia.estado).toBe('ok')
    expect(evaluar({ destino: 'tipoPago', constante: 'destajo' }).estado).toBe('ok')
  })
})

describe('validar perfil', () => {
  it('detecta obligatorios sin relación y destinos repetidos', () => {
    const v = validarPerfil({
      ...perfilTrabajador,
      relaciones: [
        { destino: 'id', origen: 'IdCodigoTrabajador' },
        { destino: 'id', origen: 'NroDocumento' },
      ],
    })
    expect(v.valido).toBe(false)
    const campos = v.errores.map((e) => e.campo)
    expect(campos).toContain('identificador')
    expect(campos).toContain('nombre')
    expect(v.errores.find((e) => e.campo === 'id')?.mensaje).toBe('Destino repetido')
  })

  it('el perfil de planilla completo es válido', () => {
    expect(validarPerfil(perfilTrabajador)).toMatchObject({ valido: true, errores: [] })
  })
})

describe('transformaciones', () => {
  it('convierten y fallan con mensajes claros', () => {
    expect(aplicarTransformacion('7,5', { tipo: 'aNumero' })).toEqual({ ok: true, valor: 7.5 })
    expect(aplicarTransformacion('abc', { tipo: 'aNumero' }).ok).toBe(false)
    expect(aplicarTransformacion('7.5', { tipo: 'aEntero' }).ok).toBe(false)
    expect(
      aplicarTransformacion(42, { tipo: 'rellenarIzquierda', largo: 6, caracter: '0' }),
    ).toEqual({
      ok: true,
      valor: '000042',
    })
    expect(aplicarTransformacion(12.345, { tipo: 'decimalACentimos' })).toEqual({
      ok: true,
      valor: 1235,
    })
    expect(aplicarTransformacion(1.005, { tipo: 'redondear', decimales: 2 })).toEqual({
      ok: true,
      valor: 1.01,
    })
    expect(aplicarTransformacion(' a ', { tipo: 'recortar' })).toEqual({ ok: true, valor: 'a' })
  })

  it('validarTipo respeta decimales y anulables', () => {
    const importe = {
      ruta: 'x',
      tipo: 'decimal',
      decimales: 2,
      obligatorio: true,
      anulable: false,
    } as const
    expect(validarTipo(10.12, importe)).toBeUndefined()
    expect(validarTipo(10.123, importe)).toContain('2 decimales')
    expect(validarTipo(null, importe)).toBeDefined()
    expect(validarTipo(null, { ...importe, anulable: true })).toBeUndefined()
  })
})

describe('sugerencias automáticas', () => {
  it('normaliza nombres de campo a palabras con sinónimos', () => {
    expect([...palabras('IdCodigoTrabajador')].sort()).toEqual(['codigo', 'trabajador'])
    expect([...palabras('NroDocumento')].sort()).toEqual(['documento', 'numero'])
    expect([...palabras('cod_centro_costo')].sort()).toEqual(['centro', 'codigo', 'costo'])
  })

  it('propone las relaciones de la planilla hacia nuestro trabajador, una por campo', () => {
    const sugerencias = sugerirRelaciones(esquemaPlanilla, ESQUEMA_TRABAJADOR)
    const mapa = Object.fromEntries(sugerencias.map((s) => [s.destino, s.origen]))
    expect(mapa).toEqual({
      id: 'IdCodigoTrabajador',
      identificador: 'NroDocumento',
      nombre: 'ApellidosNombres',
      estado: 'EstadoLaboral',
      tipoPlanillaId: 'CodPlanilla',
      tipoPago: 'ModalidadPago',
      actividadHabitualId: 'CodActividadHabitual',
      fechaIngreso: 'FechaIngreso',
    })
    // Y trae la transformación de fecha ya propuesta.
    expect(sugerencias.find((s) => s.destino === 'fechaIngreso')?.transformaciones).toEqual([
      { tipo: 'fecha', desde: 'DD/MM/AAAA', hacia: 'AAAA-MM-DD' },
    ])
    expect(new Set(sugerencias.map((s) => s.origen)).size).toBe(sugerencias.length)
  })

  it('sin alias, sugiere por parecido de palabras (ERP hacia nuestro paquete)', () => {
    const nuestro = inferirEsquema([{ trabajadorId: 'T1', cantidadJabas: 3, montoBruto: 1.5 }])
    const erp = inferirEsquema([{ IdCodigoTrabajador: 'T1', CantidadJabas: 3, ImporteBruto: 1.5 }])
    const mapa = Object.fromEntries(
      sugerirRelaciones(nuestro, erp).map((s) => [s.destino, s.origen]),
    )
    expect(mapa).toEqual({
      IdCodigoTrabajador: 'trabajadorId',
      CantidadJabas: 'cantidadJabas',
      ImporteBruto: 'montoBruto',
    })
  })
})
