/**
 * Fuente de planilla: consume la API de planilla (la que tenga la empresa) y la convierte en
 * nuestros trabajadores y catálogos.
 *
 *   descargar → comparar esquema con el perfil → homologar (perfil) → filtrar → guardar
 *
 * Todo sale de la configuración guardada: conexión, rutas de los recursos, perfiles de mapeo
 * y filtros. Si la API cambió en algo que el perfil usa, no se toca nada y se pide revisar.
 */
import { aplicarPerfil, validarPerfil } from '@compartido/mapeo/aplicar'
import { VALORES_TRABAJADOR } from '@compartido/mapeo/canonico'
import {
  compararEsquemas,
  esCambioRelevante,
  huellaEsquema,
  inferirEsquema,
  type ComparacionEsquemas,
} from '@compartido/mapeo/esquema'
import { leerRuta } from '@compartido/mapeo/rutas'
import { sugerirRelaciones, type Sugerencia } from '@compartido/mapeo/sugerir'
import type { Esquema, PerfilMapeo } from '@compartido/mapeo/tipos'
import type { Actividad, Trabajador } from '@compartido/tipos'
import type { Almacen } from '../almacen/almacen'
import type { ConfigExternos } from '../config'
import type { RepositorioDatos } from '../datos/repositorio'
import {
  descargarRegistros,
  enmascarar,
  ErrorIntegracion,
  type ConexionApi,
  type DependenciasHttp,
} from './clienteHttp'
import {
  RECURSOS_PLANILLA_PREDETERMINADOS,
  type DestinoPlanilla,
  type RecursoPlanilla,
  type RepositorioPerfiles,
} from './perfiles'

// ── Configuración de la fuente ───────────────────────────────────────────────

export interface Filtro {
  /** Campo de NUESTRO modelo de trabajador (ya homologado). */
  campo: string
  operador: 'en' | 'no-en'
  valores: string[]
}

export interface ConfigFuentePlanilla {
  conexion: ConexionApi
  recursos: RecursoPlanilla[]
  /** Filtros sobre los trabajadores ya homologados (p. ej. solo personal de cosecha). */
  filtros: Filtro[]
  /** Actividades que la app de campo permite elegir. */
  actividadesHabilitadas: string[]
}

const COLECCION_CONFIG = 'integracion-planilla'
const COLECCION_RESULTADO = 'integracion-planilla-resultado'
const MAXIMO_ERRORES_POR_RECURSO = 20

export function configPredeterminada(externos: ConfigExternos): ConfigFuentePlanilla {
  return {
    conexion: {
      urlBase: externos.planillaUrl,
      autenticacion: { tipo: 'apiKey', cabecera: 'X-Api-Key', valor: externos.planillaApiKey },
      rutaDatos: 'Datos',
      paginacion: {
        parametroPagina: 'pagina',
        parametroTamanio: 'tamanio',
        tamanio: 50,
        rutaTotalPaginas: 'Paginacion.TotalPaginas',
      },
      tiempoMaxMs: 10_000,
      reintentos: 3,
    },
    recursos: RECURSOS_PLANILLA_PREDETERMINADOS,
    filtros: [{ campo: 'actividadHabitualId', operador: 'en', valores: ['ACT-COSECHA'] }],
    actividadesHabilitadas: ['ACT-COSECHA'],
  }
}

/** Configuración para mostrar en pantalla: los secretos van enmascarados. */
export function configPublica(config: ConfigFuentePlanilla): ConfigFuentePlanilla {
  const auth = config.conexion.autenticacion
  const oculta =
    auth.tipo === 'apiKey'
      ? { ...auth, valor: enmascarar(auth.valor) }
      : auth.tipo === 'bearer'
        ? { ...auth, token: enmascarar(auth.token) }
        : auth.tipo === 'basica'
          ? { ...auth, clave: enmascarar(auth.clave) }
          : auth
  return { ...config, conexion: { ...config.conexion, autenticacion: oculta } }
}

// ── Resultado de una sincronización ──────────────────────────────────────────

export type EstadoEsquema = 'calibrado' | 'sin-cambios' | 'con-cambios' | 'requiere-revision'

export interface ResultadoRecurso {
  destino: DestinoPlanilla
  ruta: string
  recibidos: number
  aceptados: number
  rechazados: number
  errores: { indice: number; campo: string; mensaje: string; valor?: unknown }[]
  esquema: EstadoEsquema
  cambios?: ComparacionEsquemas
  /** Relaciones del perfil afectadas por un cambio de la API. */
  relacionesAfectadas?: string[]
  paginas: number
  intentos: number
}

export interface ResultadoSincronizacion {
  estado: 'ok' | 'con-advertencias' | 'requiere-revision' | 'error'
  mensaje: string
  inicio: string
  fin: string
  recursos: ResultadoRecurso[]
  trabajadores?: { homologados: number; filtrados: number; guardados: number }
}

// ── Servicio ─────────────────────────────────────────────────────────────────

export interface DependenciasFuente {
  almacen: Almacen
  externos: ConfigExternos
  perfiles: RepositorioPerfiles
  datos: RepositorioDatos
  http: DependenciasHttp
  reloj: () => Date
}

export class FuentePlanilla {
  constructor(private readonly deps: DependenciasFuente) {}

  async configuracion(): Promise<ConfigFuentePlanilla> {
    return this.deps.almacen.leer(COLECCION_CONFIG, () => configPredeterminada(this.deps.externos))
  }

  async guardarConfiguracion(config: ConfigFuentePlanilla): Promise<void> {
    await this.deps.almacen.escribir(COLECCION_CONFIG, config)
  }

  async restaurar(): Promise<void> {
    await this.deps.almacen.escribir(COLECCION_CONFIG, configPredeterminada(this.deps.externos))
    await this.deps.almacen.escribir(COLECCION_RESULTADO, null)
  }

  async ultimoResultado(): Promise<ResultadoSincronizacion | null> {
    return this.deps.almacen.leer<ResultadoSincronizacion | null>(COLECCION_RESULTADO, () => null)
  }

  /**
   * "Cargar la API" para el mapeador: trae una página de muestra, deduce su esquema, lo
   * compara con el perfil guardado y sugiere relaciones.
   */
  async explorar(destino: DestinoPlanilla): Promise<{
    muestra: unknown[]
    esquema: Esquema
    huella: string
    perfil: PerfilMapeo
    comparacion?: ComparacionEsquemas
    sugerencias: Sugerencia[]
  }> {
    const config = await this.configuracion()
    const recurso = buscarRecurso(config, destino)
    const perfil = await this.perfilDe(recurso)
    const { registros } = await descargarRegistros(
      config.conexion,
      recurso.ruta,
      { paginado: recurso.paginado, soloPrimeraPagina: true },
      this.deps.http,
    )
    const esquema = inferirEsquema(registros)
    return {
      muestra: registros.slice(0, 5),
      esquema,
      huella: huellaEsquema(esquema),
      perfil,
      ...(perfil.huellaOrigen
        ? { comparacion: compararEsquemas(perfil.esquemaOrigen, esquema) }
        : {}),
      sugerencias: sugerirRelaciones(esquema, perfil.esquemaDestino),
    }
  }

  async sincronizar(): Promise<ResultadoSincronizacion> {
    const inicio = this.deps.reloj().toISOString()
    const config = await this.configuracion()
    const recursos: ResultadoRecurso[] = []
    const homologados: Partial<Record<DestinoPlanilla, Record<string, unknown>[]>> = {}
    const calibraciones: PerfilMapeo[] = []

    const terminar = async (r: Omit<ResultadoSincronizacion, 'inicio' | 'fin' | 'recursos'>) => {
      const resultado: ResultadoSincronizacion = {
        ...r,
        inicio,
        fin: this.deps.reloj().toISOString(),
        recursos,
      }
      await this.deps.almacen.escribir(COLECCION_RESULTADO, resultado)
      return resultado
    }

    try {
      for (const recurso of config.recursos) {
        const perfil = await this.perfilDe(recurso)
        const descarga = await descargarRegistros(
          config.conexion,
          recurso.ruta,
          { paginado: recurso.paginado },
          this.deps.http,
        )
        const { resultado, registros, calibrado } = procesarRecurso(
          recurso,
          perfil,
          descarga,
          this.deps.reloj,
        )
        recursos.push(resultado)
        if (calibrado) calibraciones.push(calibrado)
        homologados[recurso.destino] = registros
      }
    } catch (error) {
      if (error instanceof ErrorIntegracion) {
        return terminar({ estado: 'error', mensaje: error.message })
      }
      throw error
    }

    const revisar = recursos.filter((r) => r.esquema === 'requiere-revision')
    if (revisar.length > 0) {
      return terminar({
        estado: 'requiere-revision',
        mensaje: `La API cambió en campos que usa el mapeo (${revisar
          .map((r) => r.ruta)
          .join(', ')}). No se actualizó nada: revise los perfiles.`,
      })
    }

    // Trabajadores: valores cerrados + filtros configurados.
    const todos = (homologados.trabajadores ?? []) as unknown as Trabajador[]
    const validos = todos.filter(
      (t) =>
        (VALORES_TRABAJADOR.estado as readonly string[]).includes(t.estado) &&
        (VALORES_TRABAJADOR.tipoPago as readonly string[]).includes(t.tipoPago),
    )
    const trabajadores = validos.filter((t) => cumpleFiltros(t, config.filtros))
    const actividades = ((homologados.actividades ?? []) as unknown as Actividad[]).map((a) => ({
      ...a,
      habilitada: config.actividadesHabilitadas.includes(a.id),
    }))

    for (const perfil of calibraciones) await this.deps.perfiles.guardar(perfil)
    await this.deps.datos.actualizarDesdePlanilla({
      trabajadores,
      fundos: homologados.fundos ?? [],
      lotes: homologados.lotes ?? [],
      centrosCosto: homologados.centrosCosto ?? [],
      actividades,
      labores: homologados.labores ?? [],
      tiposPlanilla: homologados.tiposPlanilla ?? [],
      // Los registros ya pasaron por el perfil, que valida contra nuestro esquema canónico.
    } as unknown as Parameters<RepositorioDatos['actualizarDesdePlanilla']>[0])

    const advertencias =
      recursos.some((r) => r.rechazados > 0 || r.esquema === 'con-cambios') ||
      validos.length < todos.length
    return terminar({
      estado: advertencias ? 'con-advertencias' : 'ok',
      mensaje: advertencias
        ? 'Sincronizado, con registros rechazados o cambios menores en la API.'
        : 'Sincronizado sin observaciones.',
      trabajadores: {
        homologados: todos.length,
        filtrados: todos.length - trabajadores.length,
        guardados: trabajadores.length,
      },
    })
  }

  private async perfilDe(recurso: RecursoPlanilla): Promise<PerfilMapeo> {
    const perfil = await this.deps.perfiles.obtener(recurso.perfilId)
    if (!perfil) throw new ErrorIntegracion(`No existe el perfil "${recurso.perfilId}"`)
    return perfil
  }
}

function buscarRecurso(config: ConfigFuentePlanilla, destino: DestinoPlanilla): RecursoPlanilla {
  const recurso = config.recursos.find((r) => r.destino === destino)
  if (!recurso) throw new ErrorIntegracion(`No hay un recurso configurado para "${destino}"`)
  return recurso
}

function procesarRecurso(
  recurso: RecursoPlanilla,
  perfil: PerfilMapeo,
  descarga: { registros: unknown[]; paginas: number; intentos: number },
  reloj: () => Date,
): { resultado: ResultadoRecurso; registros: Record<string, unknown>[]; calibrado?: PerfilMapeo } {
  const esquema = inferirEsquema(descarga.registros)
  const huella = huellaEsquema(esquema)
  const base = {
    destino: recurso.destino,
    ruta: recurso.ruta,
    recibidos: descarga.registros.length,
    paginas: descarga.paginas,
    intentos: descarga.intentos,
  }

  let estadoEsquema: EstadoEsquema = 'sin-cambios'
  let calibrado: PerfilMapeo | undefined
  let cambios: ComparacionEsquemas | undefined

  if (!perfil.huellaOrigen) {
    // Primera vez: el perfil adopta el esquema real de la API, si las relaciones calzan.
    calibrado = {
      ...perfil,
      esquemaOrigen: esquema,
      huellaOrigen: huella,
      actualizado: reloj().toISOString(),
    }
    const validacion = validarPerfil(calibrado)
    if (!validacion.valido) {
      return {
        resultado: {
          ...base,
          aceptados: 0,
          rechazados: base.recibidos,
          errores: validacion.errores.map((e) => ({ indice: -1, ...e })),
          esquema: 'requiere-revision',
          relacionesAfectadas: validacion.errores.map((e) => e.campo),
        },
        registros: [],
      }
    }
    estadoEsquema = 'calibrado'
  } else if (huella !== perfil.huellaOrigen) {
    cambios = compararEsquemas(perfil.esquemaOrigen, esquema)
    const tocados = new Set([
      ...cambios.eliminados,
      ...cambios.cambiados.filter(esCambioRelevante).map((c) => c.ruta),
    ])
    const afectadas = perfil.relaciones
      .filter((r) => r.origen !== undefined && tocados.has(r.origen as string))
      .map((r) => r.destino)
    if (afectadas.length > 0) {
      return {
        resultado: {
          ...base,
          aceptados: 0,
          rechazados: 0,
          errores: [],
          esquema: 'requiere-revision',
          cambios,
          relacionesAfectadas: afectadas,
        },
        registros: [],
      }
    }
    estadoEsquema = cambios.agregados.length > 0 || tocados.size > 0 ? 'con-cambios' : 'sin-cambios'
  }

  const registros: Record<string, unknown>[] = []
  const errores: ResultadoRecurso['errores'] = []
  let rechazados = 0
  descarga.registros.forEach((registro, indice) => {
    const { valor, errores: fallas } = aplicarPerfil(calibrado ?? perfil, registro)
    if (fallas.length > 0) {
      rechazados++
      for (const f of fallas) {
        if (errores.length < MAXIMO_ERRORES_POR_RECURSO) errores.push({ indice, ...f })
      }
      return
    }
    registros.push(valor)
  })

  return {
    resultado: {
      ...base,
      aceptados: registros.length,
      rechazados,
      errores,
      esquema: estadoEsquema,
      ...(cambios ? { cambios } : {}),
    },
    registros,
    ...(calibrado ? { calibrado } : {}),
  }
}

function cumpleFiltros(registro: object, filtros: Filtro[]): boolean {
  return filtros.every((f) => {
    const valor = leerRuta(registro, f.campo)
    const incluido = typeof valor === 'string' && f.valores.includes(valor)
    return f.operador === 'en' ? incluido : !incluido
  })
}
