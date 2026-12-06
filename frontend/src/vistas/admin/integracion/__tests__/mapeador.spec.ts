import { describe, expect, it } from 'vitest'
import { ESQUEMA_TRABAJADOR } from '@compartido/mapeo/canonico'
import type { Esquema, Relacion } from '@compartido/mapeo/tipos'
import {
  conRelacion,
  desdeSugerencia,
  etiquetaLinea,
  filasDestino,
  hayCambios,
  ordenarPorPareja,
  leerValor,
  resumenRelacion,
  tipoLegible,
  validar,
  valoresEnMuestra,
} from '../mapeador'

const origen: Esquema = {
  campos: [
    { ruta: 'IdCodigoTrabajador', tipo: 'texto', obligatorio: true, anulable: false },
    { ruta: 'NroDocumento', tipo: 'entero', obligatorio: true, anulable: false },
    { ruta: 'ApellidosNombres', tipo: 'texto', obligatorio: true, anulable: false },
    { ruta: 'FechaAlta', tipo: 'fecha', formato: 'DD/MM/AAAA', obligatorio: true, anulable: false },
  ],
}

const relaciones: Relacion[] = [
  { destino: 'id', origen: 'IdCodigoTrabajador' },
  { destino: 'identificador', origen: 'NroDocumento' },
  { destino: 'fechaIngreso', origen: 'FechaIngreso' },
]

function filas(rel: Relacion[] = relaciones) {
  const validacion = validar(origen, ESQUEMA_TRABAJADOR, rel)
  const sugerencias = [
    { origen: 'FechaAlta', destino: 'fechaIngreso', puntaje: 1 },
    { origen: 'ApellidosNombres', destino: 'nombre', puntaje: 1 },
  ]
  return filasDestino(ESQUEMA_TRABAJADOR, rel, validacion, sugerencias)
}

describe('mapeador', () => {
  it('da a cada campo de destino su estado del semáforo', () => {
    const porCampo = Object.fromEntries(filas().map((f) => [f.campo.ruta, f.estado]))
    expect(porCampo.id).toBe('ok')
    expect(porCampo.identificador).toBe('convertir') // entero → texto
    expect(porCampo.fechaIngreso).toBe('error') // el campo ya no existe en la API
    expect(porCampo.nombre).toBe('falta') // obligatorio sin relación
    expect(porCampo.actividadHabitualId).toBe('libre') // opcional sin relación
  })

  it('ofrece la sugerencia solo donde hace falta', () => {
    const f = filas()
    expect(f.find((x) => x.campo.ruta === 'fechaIngreso')?.sugerencia?.origen).toBe('FechaAlta')
    expect(f.find((x) => x.campo.ruta === 'nombre')?.sugerencia?.origen).toBe('ApellidosNombres')
    expect(f.find((x) => x.campo.ruta === 'id')?.sugerencia).toBeUndefined()
  })

  it('aplicar una sugerencia reemplaza la relación rota y conserva las equivalencias', () => {
    const anterior: Relacion = {
      destino: 'fechaIngreso',
      origen: 'FechaIngreso',
      porDefecto: null,
    }
    const nueva = desdeSugerencia(
      {
        origen: 'FechaAlta',
        destino: 'fechaIngreso',
        puntaje: 1,
        transformaciones: [{ tipo: 'fecha', desde: 'DD/MM/AAAA', hacia: 'AAAA-MM-DD' }],
      },
      anterior,
    )
    const resultado = conRelacion(relaciones, nueva)
    expect(resultado).toHaveLength(3)
    expect(resultado[2]).toEqual({
      porDefecto: null,
      destino: 'fechaIngreso',
      origen: 'FechaAlta',
      transformaciones: [{ tipo: 'fecha', desde: 'DD/MM/AAAA', hacia: 'AAAA-MM-DD' }],
    })
    expect(filas(resultado).find((x) => x.campo.ruta === 'fechaIngreso')?.estado).toBe('ok')
  })

  it('describe tipos y conversiones en palabras', () => {
    expect(tipoLegible({ tipo: 'fecha', formato: 'DD/MM/AAAA' })).toBe('fecha DD/MM/AAAA')
    expect(tipoLegible({ tipo: 'lista', tipoElemento: 'texto' })).toBe('lista de texto')
    expect(
      resumenRelacion({
        destino: 'estado',
        origen: 'EstadoLaboral',
        equivalencias: [
          { origen: 'A', destino: 'activo' },
          { origen: 'C', destino: 'cesado' },
        ],
        transformaciones: [{ tipo: 'recortar' }],
      }),
    ).toBe('2 equivalencias · sin espacios')
  })

  it('lee los valores distintos de la muestra y convierte lo escrito al tipo del destino', () => {
    const muestra = [{ E: 'A' }, { E: 'C' }, { E: 'A' }, { E: null }]
    expect(valoresEnMuestra(muestra, 'E')).toEqual(['A', 'C', null])
    expect(leerValor('12,5', { tipo: 'decimal' })).toBe(12.5)
    expect(leerValor('sí', { tipo: 'booleano' })).toBe(true)
    expect(leerValor('  ', { tipo: 'texto' })).toBeNull()
  })

  it('un cambio solo de entero a decimal no cuenta como cambio de la API', () => {
    expect(hayCambios(undefined)).toBe(false)
    expect(
      hayCambios({
        iguales: false,
        agregados: [],
        eliminados: [],
        cambiados: [{ ruta: 'x', antes: { tipo: 'entero' }, despues: { tipo: 'decimal' } }],
      }),
    ).toBe(false)
  })
})

describe('orden del lienzo', () => {
  it('ordena por la posición de la pareja y deja cada lista bajo su cabecera', () => {
    const campos = [
      { ruta: 'B' },
      { ruta: 'Detalle' },
      { ruta: 'Detalle[].Y' },
      { ruta: 'Detalle[].X' },
      { ruta: 'A' },
      { ruta: 'Libre' },
    ]
    const pareja: Record<string, number> = { A: 0, B: 1, 'Detalle[].X': 2, 'Detalle[].Y': 3 }
    expect(ordenarPorPareja(campos, (r) => pareja[r]).map((c) => c.ruta)).toEqual([
      'A',
      'B',
      'Detalle',
      'Detalle[].X',
      'Detalle[].Y',
      'Libre',
    ])
  })
})

describe('etiqueta de la línea', () => {
  it('nombra el estado cuando no es compatible y abrevia las conversiones', () => {
    expect(etiquetaLinea({ estado: 'convertir' })).toBe('falta convertir')
    expect(etiquetaLinea({ estado: 'error' })).toBe('no calza')
    expect(
      etiquetaLinea({
        estado: 'ok',
        relacion: {
          destino: 'f',
          origen: 'F',
          equivalencias: [{ origen: 'A', destino: 'a' }],
          transformaciones: [{ tipo: 'fecha', desde: 'DD/MM/AAAA', hacia: 'AAAA-MM-DD' }],
        },
      }),
    ).toBe('1 equiv. · fecha → ISO')
    expect(etiquetaLinea({ estado: 'ok', relacion: { destino: 'x', origen: 'X' } })).toBe('')
  })
})
