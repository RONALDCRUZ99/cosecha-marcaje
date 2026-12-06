/**
 * API de PLANILLA SIMULADA: imita el sistema de RR.HH. de una empresa cualquiera.
 *
 * A propósito NO usa nuestro modelo: nombres de campo distintos (`IdCodigoTrabajador`,
 * `NroDocumento`, `EstadoLaboral`…), códigos propios (`A`/`C`/`V`, `DESTAJO`, `OBR`),
 * fechas `DD/MM/AAAA`, paginación y su propia autenticación (`X-Api-Key`). Además trae a
 * todo el personal de la empresa, no solo al de cosecha: filtrar es trabajo de nuestro
 * backend. Así se demuestra el mapeador y el filtrado.
 *
 * Los nombres son genéricos e inventados; no reflejan ningún sistema real.
 */
import { Hono } from 'hono'
import type { EstadoTrabajador, TipoPago, Trabajador } from '@compartido/tipos'
import type { ConfigExternos } from '../config'
import { crearAleatorio } from '../datos/aleatorio'
import type { RepositorioDatos } from '../datos/repositorio'
import { errorExterno, requiereClave, simularRed, type Simulacion } from './simulacion'

export interface PersonaPlanilla {
  IdCodigoTrabajador: string
  TipoDocumento: 'DNI'
  NroDocumento: string
  ApellidosNombres: string
  EstadoLaboral: 'A' | 'C' | 'V'
  CodPlanilla: string
  ModalidadPago: 'DESTAJO' | 'JORNAL' | 'MIXTO'
  CodActividadHabitual: string
  FechaIngreso: string
}

const ESTADO: Record<EstadoTrabajador, PersonaPlanilla['EstadoLaboral']> = {
  activo: 'A',
  cesado: 'C',
  vacaciones: 'V',
}
const MODALIDAD: Record<TipoPago, PersonaPlanilla['ModalidadPago']> = {
  destajo: 'DESTAJO',
  jornal: 'JORNAL',
  mixto: 'MIXTO',
}
/** Códigos de planilla del sistema externo. */
export const COD_PLANILLA: Record<string, string> = {
  'TP-OBREROS': 'OBR',
  'TP-EVENTUALES': 'EVE',
  'TP-CONTRATISTA': 'CON',
}

const TAMANIO_POR_DEFECTO = 50
const TAMANIO_MAXIMO = 100

export interface DependenciasPlanilla {
  repositorio: RepositorioDatos
  config: ConfigExternos
  simulacion: Simulacion
  semilla: number
  /**
   * Versión de la API que se publica (solo para la demo): la 2 simula que el proveedor
   * cambió su API — renombra `FechaIngreso` a `FechaAlta` y entrega `NroDocumento` como
   * número —, para mostrar cómo el mapeador detecta el cambio y se reconfigura sin código.
   */
  version?: () => Promise<number>
}

export function crearApiPlanilla({
  repositorio,
  config,
  simulacion,
  semilla,
  version = async () => 1,
}: DependenciasPlanilla) {
  const api = new Hono()
  api.use('*', simularRed(config, simulacion))
  api.use(
    '*',
    requiereClave((c) => c.req.header('X-Api-Key'), config.planillaApiKey),
  )

  api.get('/personal', async (c) => {
    const pagina = enteroPositivo(c.req.query('pagina'), 1)
    const tamanio = enteroPositivo(c.req.query('tamanio'), TAMANIO_POR_DEFECTO)
    if (pagina === undefined || tamanio === undefined || tamanio > TAMANIO_MAXIMO) {
      return errorExterno(
        c,
        400,
        'PARAMETRO_INVALIDO',
        `pagina debe ser >= 1 y tamanio entre 1 y ${TAMANIO_MAXIMO}`,
      )
    }

    const base = await personalCompleto(repositorio, semilla)
    const personal = (await version()) === 2 ? base.map(aVersion2) : base
    const totalPaginas = Math.max(1, Math.ceil(personal.length / tamanio))
    return c.json({
      Datos: personal.slice((pagina - 1) * tamanio, pagina * tamanio),
      Paginacion: {
        Pagina: pagina,
        TamanioPagina: tamanio,
        TotalRegistros: personal.length,
        TotalPaginas: totalPaginas,
      },
    })
  })

  api.get('/catalogos/:nombre', async (c) => {
    const catalogos = await repositorio.catalogos()
    if (!catalogos) return errorExterno(c, 404, 'SIN_DATOS', 'No hay datos cargados')
    const nombre = c.req.param('nombre')
    const datos = catalogoExterno(nombre, catalogos)
    if (!datos) {
      return errorExterno(c, 404, 'CATALOGO_INEXISTENTE', `No existe el catálogo "${nombre}"`, {
        disponibles: NOMBRES_CATALOGO,
      })
    }
    return c.json({ Datos: datos })
  })

  return api
}

const NOMBRES_CATALOGO = [
  'fundos',
  'lotes',
  'centros-costo',
  'actividades',
  'labores',
  'tipos-planilla',
] as const

type Catalogos = NonNullable<Awaited<ReturnType<RepositorioDatos['catalogos']>>>

function catalogoExterno(nombre: string, cat: Catalogos): unknown[] | undefined {
  switch (nombre) {
    case 'fundos':
      return cat.fundos.map((f) => ({ CodFundo: f.id, DescFundo: f.nombre }))
    case 'lotes':
      return cat.lotes.map((l) => ({
        CodLote: l.id,
        DescLote: l.nombre,
        CodFundo: l.fundoId,
        Cultivo: l.cultivo ?? null,
        CentrosCosto: [...l.centroCostoIds],
      }))
    case 'centros-costo':
      return cat.centrosCosto.map((cc) => ({
        CodCentroCosto: cc.id,
        CodContable: cc.codigo,
        DescCentroCosto: cc.nombre,
      }))
    case 'actividades':
      return cat.actividades.map((a) => ({
        CodActividad: a.id,
        DescActividad: a.nombre,
        Vigente: 'S',
      }))
    case 'labores':
      return cat.labores.map((l) => ({
        CodLabor: l.id,
        DescLabor: l.nombre,
        CodActividad: l.actividadId,
      }))
    case 'tipos-planilla':
      return cat.tiposPlanilla.map((t) => ({
        CodPlanilla: COD_PLANILLA[t.id] ?? t.id,
        DescPlanilla: t.nombre,
      }))
    default:
      return undefined
  }
}

/** Personal de cosecha (nuestros trabajadores) + personal de otras labores de la empresa. */
async function personalCompleto(
  repositorio: RepositorioDatos,
  semilla: number,
): Promise<PersonaPlanilla[]> {
  const trabajadores = await repositorio.trabajadores()
  const cosecha = trabajadores.map((t, i) => aPersona(t, 'ACT-COSECHA', fechaIngreso(i)))
  return [...cosecha, ...personalDeOtrasLabores(semilla, trabajadores)]
}

function aPersona(t: Trabajador, actividad: string, ingreso: string): PersonaPlanilla {
  return {
    IdCodigoTrabajador: t.id,
    TipoDocumento: 'DNI',
    NroDocumento: t.identificador,
    ApellidosNombres: t.nombre.toUpperCase(),
    EstadoLaboral: ESTADO[t.estado],
    CodPlanilla: COD_PLANILLA[t.tipoPlanillaId] ?? t.tipoPlanillaId,
    ModalidadPago: MODALIDAD[t.tipoPago],
    CodActividadHabitual: actividad,
    FechaIngreso: ingreso,
  }
}

/** Fecha de ingreso inventada y estable, en el formato del sistema externo. */
function fechaIngreso(indice: number): string {
  const dia = String((indice % 27) + 1).padStart(2, '0')
  const mes = String((indice % 12) + 1).padStart(2, '0')
  return `${dia}/${mes}/${2019 + (indice % 6)}`
}

function personalDeOtrasLabores(semilla: number, existentes: Trabajador[]): PersonaPlanilla[] {
  const azar = crearAleatorio(semilla + 1)
  const usados = new Set(existentes.map((t) => t.identificador))
  return Array.from({ length: 12 }, (_, i) => {
    let documento: string
    do {
      documento = `${azar.elegir(['4', '7'])}${String(azar.entero(0, 9_999_999)).padStart(7, '0')}`
    } while (usados.has(documento))
    usados.add(documento)
    return {
      IdCodigoTrabajador: `T${900 + i + 1}`,
      TipoDocumento: 'DNI' as const,
      NroDocumento: documento,
      ApellidosNombres: `PERSONAL ${i < 6 ? 'PODA' : 'RIEGO'} ${String(i + 1).padStart(2, '0')}`,
      EstadoLaboral: 'A' as const,
      CodPlanilla: 'OBR',
      ModalidadPago: 'JORNAL' as const,
      CodActividadHabitual: i < 6 ? 'ACT-PODA' : 'ACT-RIEGO',
      FechaIngreso: fechaIngreso(i + 100),
    }
  })
}

/** La "versión 2" de la API simulada: otro nombre y otro tipo en dos campos. */
function aVersion2({ FechaIngreso, NroDocumento, ...resto }: PersonaPlanilla) {
  return { ...resto, NroDocumento: Number(NroDocumento), FechaAlta: FechaIngreso }
}

function enteroPositivo(valor: string | undefined, porDefecto: number): number | undefined {
  if (valor === undefined) return porDefecto
  const n = Number(valor)
  return Number.isInteger(n) && n >= 1 ? n : undefined
}
