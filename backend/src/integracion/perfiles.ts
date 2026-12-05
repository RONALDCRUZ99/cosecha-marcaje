/**
 * Perfiles de mapeo guardados. Los predeterminados de la demo apuntan a la API de planilla
 * simulada; su esquema de origen queda vacío hasta la primera sincronización, que lo
 * "calibra" con lo que la API realmente devuelve.
 */
import {
  ESQUEMA_PAQUETE_COSECHA,
  ESQUEMA_ACTIVIDAD,
  ESQUEMA_CENTRO_COSTO,
  ESQUEMA_FUNDO,
  ESQUEMA_LABOR,
  ESQUEMA_LOTE,
  ESQUEMA_TIPO_PLANILLA,
  ESQUEMA_TRABAJADOR,
} from '@compartido/mapeo/canonico'
import type { Esquema, PerfilMapeo, Relacion } from '@compartido/mapeo/tipos'
import type { Almacen } from '../almacen/almacen'

const COLECCION = 'perfiles-mapeo'

/** Qué guardamos de cada recurso de la planilla y con qué perfil se homologa. */
export type DestinoPlanilla =
  'trabajadores' | 'fundos' | 'lotes' | 'centrosCosto' | 'actividades' | 'labores' | 'tiposPlanilla'

export interface RecursoPlanilla {
  destino: DestinoPlanilla
  /** Ruta del recurso en la API (configurable). */
  ruta: string
  paginado: boolean
  perfilId: string
}

export const RECURSOS_PLANILLA_PREDETERMINADOS: RecursoPlanilla[] = [
  { destino: 'trabajadores', ruta: 'personal', paginado: true, perfilId: 'planilla-trabajadores' },
  { destino: 'fundos', ruta: 'catalogos/fundos', paginado: false, perfilId: 'planilla-fundos' },
  { destino: 'lotes', ruta: 'catalogos/lotes', paginado: false, perfilId: 'planilla-lotes' },
  {
    destino: 'centrosCosto',
    ruta: 'catalogos/centros-costo',
    paginado: false,
    perfilId: 'planilla-centros-costo',
  },
  {
    destino: 'actividades',
    ruta: 'catalogos/actividades',
    paginado: false,
    perfilId: 'planilla-actividades',
  },
  { destino: 'labores', ruta: 'catalogos/labores', paginado: false, perfilId: 'planilla-labores' },
  {
    destino: 'tiposPlanilla',
    ruta: 'catalogos/tipos-planilla',
    paginado: false,
    perfilId: 'planilla-tipos-planilla',
  },
]

const VACIO: Esquema = { campos: [] }

function perfil(
  id: string,
  nombre: string,
  recurso: string,
  esquemaDestino: Esquema,
  relaciones: Relacion[],
): PerfilMapeo {
  return {
    id,
    nombre,
    direccion: 'entrada',
    recurso,
    version: 1,
    esquemaOrigen: VACIO,
    esquemaDestino,
    huellaOrigen: '',
    relaciones,
    actualizado: '',
  }
}

const directo = (destino: string, origen: string): Relacion => ({ destino, origen })

export function perfilesPredeterminados(): PerfilMapeo[] {
  return [
    perfil('planilla-trabajadores', 'Planilla → Trabajadores', 'personal', ESQUEMA_TRABAJADOR, [
      directo('id', 'IdCodigoTrabajador'),
      directo('identificador', 'NroDocumento'),
      directo('nombre', 'ApellidosNombres'),
      {
        destino: 'estado',
        origen: 'EstadoLaboral',
        equivalencias: [
          { origen: 'A', destino: 'activo' },
          { origen: 'C', destino: 'cesado' },
          { origen: 'V', destino: 'vacaciones' },
        ],
      },
      directo('tipoPlanillaId', 'CodPlanilla'),
      {
        destino: 'tipoPago',
        origen: 'ModalidadPago',
        equivalencias: [
          { origen: 'DESTAJO', destino: 'destajo' },
          { origen: 'JORNAL', destino: 'jornal' },
          { origen: 'MIXTO', destino: 'mixto' },
        ],
      },
      directo('actividadHabitualId', 'CodActividadHabitual'),
      {
        destino: 'fechaIngreso',
        origen: 'FechaIngreso',
        transformaciones: [{ tipo: 'fecha', desde: 'DD/MM/AAAA', hacia: 'AAAA-MM-DD' }],
      },
    ]),
    perfil('planilla-fundos', 'Planilla → Fundos', 'catalogos/fundos', ESQUEMA_FUNDO, [
      directo('id', 'CodFundo'),
      directo('nombre', 'DescFundo'),
    ]),
    perfil('planilla-lotes', 'Planilla → Lotes', 'catalogos/lotes', ESQUEMA_LOTE, [
      directo('id', 'CodLote'),
      directo('nombre', 'DescLote'),
      directo('fundoId', 'CodFundo'),
      directo('centroCostoIds', 'CentrosCosto'),
      directo('cultivo', 'Cultivo'),
    ]),
    perfil(
      'planilla-centros-costo',
      'Planilla → Centros de costo',
      'catalogos/centros-costo',
      ESQUEMA_CENTRO_COSTO,
      [
        directo('id', 'CodCentroCosto'),
        directo('codigo', 'CodContable'),
        directo('nombre', 'DescCentroCosto'),
      ],
    ),
    perfil(
      'planilla-actividades',
      'Planilla → Actividades',
      'catalogos/actividades',
      ESQUEMA_ACTIVIDAD,
      [directo('id', 'CodActividad'), directo('nombre', 'DescActividad')],
    ),
    perfil('planilla-labores', 'Planilla → Labores', 'catalogos/labores', ESQUEMA_LABOR, [
      directo('id', 'CodLabor'),
      directo('nombre', 'DescLabor'),
      directo('actividadId', 'CodActividad'),
    ]),
    perfil(
      'planilla-tipos-planilla',
      'Planilla → Tipos de planilla',
      'catalogos/tipos-planilla',
      ESQUEMA_TIPO_PLANILLA,
      [directo('id', 'CodPlanilla'), directo('nombre', 'DescPlanilla')],
    ),
  ]
}

/**
 * Perfil de SALIDA: nuestro paquete de cosecha → contrato del ERP. El esquema de destino se
 * lee del ERP en el primer envío ("calibración").
 */
export function perfilErpPredeterminado(): PerfilMapeo {
  return {
    id: 'erp-parte-cosecha',
    nombre: 'Paquete de cosecha → ERP',
    direccion: 'salida',
    recurso: 'partes-cosecha',
    version: 1,
    esquemaOrigen: ESQUEMA_PAQUETE_COSECHA,
    esquemaDestino: VACIO,
    huellaOrigen: '',
    huellaDestino: '',
    actualizado: '',
    relaciones: [
      directo('IdLoteEnvio', 'id'),
      directo('FechaProceso', 'fecha'),
      directo('CodEmpresa', 'empresaId'),
      directo('Detalle[].IdCodigoTrabajador', 'detalle[].trabajadorId'),
      directo('Detalle[].Fecha', 'detalle[].fecha'),
      directo('Detalle[].CodCentroCosto', 'detalle[].centroCostoId'),
      directo('Detalle[].CodLabor', 'detalle[].laborId'),
      directo('Detalle[].CantidadJabas', 'detalle[].jabas'),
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
    ],
  }
}

export class RepositorioPerfiles {
  constructor(private readonly almacen: Almacen) {}

  async listar(): Promise<PerfilMapeo[]> {
    const guardados = await this.almacen.leer(COLECCION, todosLosPredeterminados)
    // Perfiles nuevos de versiones posteriores se agregan sin pisar los guardados.
    const faltantes = todosLosPredeterminados().filter((p) => !guardados.some((g) => g.id === p.id))
    return [...guardados, ...faltantes]
  }

  async obtener(id: string): Promise<PerfilMapeo | undefined> {
    return (await this.listar()).find((p) => p.id === id)
  }

  async guardar(perfil: PerfilMapeo): Promise<void> {
    const perfiles = await this.listar()
    const i = perfiles.findIndex((p) => p.id === perfil.id)
    if (i === -1) perfiles.push(perfil)
    else perfiles[i] = perfil
    await this.almacen.escribir(COLECCION, perfiles)
  }

  async restaurar(): Promise<void> {
    await this.almacen.escribir(COLECCION, todosLosPredeterminados())
  }
}

function todosLosPredeterminados(): PerfilMapeo[] {
  return [...perfilesPredeterminados(), perfilErpPredeterminado()]
}
