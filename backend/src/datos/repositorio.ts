/**
 * Guarda y lee los datos de trabajo en el almacén, una colección por tipo de dato.
 */
import type { Almacen } from '../almacen/almacen'
import type { DatosDemo } from './generador'

type Catalogos = Pick<
  DatosDemo,
  | 'empresa'
  | 'campania'
  | 'fundos'
  | 'centrosCosto'
  | 'lotes'
  | 'actividades'
  | 'labores'
  | 'tiposPlanilla'
>

export interface ResumenDatos {
  cargados: boolean
  trabajadores: number
  jabas: number
  horas: number
  partes: number
  fechas: string[]
}

export class RepositorioDatos {
  constructor(private readonly almacen: Almacen) {}

  /** Reemplaza todos los datos de trabajo por los de ejemplo. No toca la bitácora. */
  async reemplazarTodo(datos: DatosDemo): Promise<void> {
    const { trabajadores, configuracion, jabas, horas, partes, ...catalogos } = datos
    await Promise.all([
      this.almacen.escribir<Catalogos>('catalogos', catalogos),
      this.almacen.escribir('trabajadores', trabajadores),
      this.almacen.escribir('configuracion', configuracion),
      this.almacen.escribir('jabas', jabas),
      this.almacen.escribir('horas', horas),
      this.almacen.escribir('partes', partes),
    ])
  }

  /**
   * Reemplaza trabajadores y catálogos con lo homologado desde la API de planilla. Conserva
   * los datos que no vienen de la planilla (empresa y campaña).
   */
  async actualizarDesdePlanilla(
    datos: Pick<DatosDemo, 'trabajadores'> &
      Pick<
        Catalogos,
        'fundos' | 'lotes' | 'centrosCosto' | 'actividades' | 'labores' | 'tiposPlanilla'
      >,
  ): Promise<void> {
    const { trabajadores, ...catalogos } = datos
    const actuales = await this.catalogos()
    await Promise.all([
      this.almacen.escribir<Catalogos>('catalogos', {
        empresa: actuales?.empresa ?? { id: 'E1', nombre: 'Empresa' },
        campania: actuales?.campania ?? { id: 'CAMP', nombre: 'Campaña', cultivo: '' },
        ...catalogos,
      }),
      this.almacen.escribir('trabajadores', trabajadores),
    ])
  }

  async catalogos(): Promise<Catalogos | undefined> {
    return this.almacen.leer<Catalogos | undefined>('catalogos', () => undefined)
  }

  async trabajadores(): Promise<DatosDemo['trabajadores']> {
    return this.almacen.leer('trabajadores', () => [])
  }

  async configuracion(): Promise<DatosDemo['configuracion'] | undefined> {
    return this.almacen.leer<DatosDemo['configuracion'] | undefined>(
      'configuracion',
      () => undefined,
    )
  }

  async jabas(): Promise<DatosDemo['jabas']> {
    return this.almacen.leer('jabas', () => [])
  }

  async horas(): Promise<DatosDemo['horas']> {
    return this.almacen.leer('horas', () => [])
  }

  async partes(): Promise<DatosDemo['partes']> {
    return this.almacen.leer('partes', () => [])
  }

  async guardarConfiguracion(c: DatosDemo['configuracion']): Promise<void> {
    await this.almacen.escribir('configuracion', c)
  }

  async guardarJabas(jabas: DatosDemo['jabas']): Promise<void> {
    await this.almacen.escribir('jabas', jabas)
  }

  async guardarHoras(horas: DatosDemo['horas']): Promise<void> {
    await this.almacen.escribir('horas', horas)
  }

  async guardarPartes(partes: DatosDemo['partes']): Promise<void> {
    await this.almacen.escribir('partes', partes)
  }

  async resumen(): Promise<ResumenDatos> {
    const [catalogos, trabajadores, jabas, horas, partes] = await Promise.all([
      this.catalogos(),
      this.trabajadores(),
      this.jabas(),
      this.horas(),
      this.partes(),
    ])
    return {
      cargados: catalogos !== undefined,
      trabajadores: trabajadores.length,
      jabas: jabas.length,
      horas: horas.length,
      partes: partes.length,
      fechas: [...new Set(jabas.map((j) => j.fecha))].sort(),
    }
  }
}
