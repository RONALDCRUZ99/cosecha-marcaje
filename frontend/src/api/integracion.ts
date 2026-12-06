/**
 * Llamadas del mapeador visual (Integración): explorar las APIs externas, leer y guardar
 * perfiles de mapeo, vista previa y la simulación de cambio de API de la demo.
 */
import type { ResultadoMapeo, ValidacionPerfil } from '@compartido/mapeo/aplicar'
import type { ComparacionEsquemas } from '@compartido/mapeo/esquema'
import type { Sugerencia } from '@compartido/mapeo/sugerir'
import type { Esquema, PerfilMapeo, Relacion } from '@compartido/mapeo/tipos'
import { useSesion } from '@/stores/sesion'
import { api } from './cliente'

export interface ResumenPerfil {
  id: string
  nombre: string
  direccion: 'entrada' | 'salida'
  recurso: string
  version: number
  relaciones: number
  calibrado: boolean
  actualizado: string
}

export interface RecursoPlanilla {
  destino: string
  ruta: string
  paginado: boolean
  perfilId: string
}

export interface ConfigPlanilla {
  configuracion: { conexion: { urlBase: string }; recursos: RecursoPlanilla[] }
  ultimaSincronizacion: ResultadoSincronizacion | null
}

export interface ResultadoSincronizacion {
  estado: 'ok' | 'con-advertencias' | 'requiere-revision' | 'error'
  mensaje: string
  fin: string
  trabajadores?: { homologados: number; filtrados: number; guardados: number }
}

/** Lo que devuelve "cargar la API", igual para entrada y salida. */
export interface Exploracion {
  esquemaOrigen: Esquema
  esquemaDestino: Esquema
  perfil: PerfilMapeo
  comparacion?: ComparacionEsquemas
  sugerencias: Sugerencia[]
  muestra: unknown[]
}

export interface VistaPrevia {
  validacion: ValidacionPerfil
  resultados: (ResultadoMapeo & { origen: unknown })[]
}

function con<T>(ruta: string, metodo: 'GET' | 'POST' | 'PUT' = 'GET', cuerpo?: unknown) {
  return api<T>(`/api/admin${ruta}`, { metodo, cuerpo, token: useSesion().token })
}

/** Cuerpo con el esquema que el mapeador lee de la API (origen en la entrada, destino en la salida). */
function esquemaDe(
  perfil: PerfilMapeo,
  exploracion: Pick<Exploracion, 'esquemaOrigen' | 'esquemaDestino'>,
) {
  return perfil.direccion === 'salida'
    ? { esquemaDestino: exploracion.esquemaDestino }
    : { esquemaOrigen: exploracion.esquemaOrigen }
}

export const integracion = {
  perfiles: () => con<ResumenPerfil[]>('/integracion/perfiles'),
  planilla: () => con<ConfigPlanilla>('/integracion/planilla'),

  async explorar(perfil: ResumenPerfil, recursos: RecursoPlanilla[]): Promise<Exploracion> {
    if (perfil.direccion === 'salida') {
      const r = await con<{
        contrato: Esquema
        perfil: PerfilMapeo
        comparacion?: ComparacionEsquemas
        sugerencias: Sugerencia[]
      }>('/integracion/erp/explorar', 'POST')
      return {
        esquemaOrigen: r.perfil.esquemaOrigen,
        esquemaDestino: r.contrato,
        perfil: r.perfil,
        ...(r.comparacion ? { comparacion: r.comparacion } : {}),
        sugerencias: r.sugerencias,
        muestra: [],
      }
    }
    const recurso = recursos.find((x) => x.perfilId === perfil.id)
    const r = await con<{
      muestra: unknown[]
      esquema: Esquema
      perfil: PerfilMapeo
      comparacion?: ComparacionEsquemas
      sugerencias: Sugerencia[]
    }>('/integracion/planilla/explorar', 'POST', { destino: recurso?.destino })
    return {
      esquemaOrigen: r.esquema,
      esquemaDestino: r.perfil.esquemaDestino,
      perfil: r.perfil,
      ...(r.comparacion ? { comparacion: r.comparacion } : {}),
      sugerencias: r.sugerencias,
      muestra: r.muestra,
    }
  },

  vistaPrevia: (perfil: PerfilMapeo, exploracion: Exploracion, relaciones: Relacion[]) =>
    con<VistaPrevia>(`/integracion/perfiles/${perfil.id}/vista-previa`, 'POST', {
      relaciones,
      ...esquemaDe(perfil, exploracion),
      ...(perfil.direccion === 'entrada' ? { registros: exploracion.muestra } : {}),
    }),

  guardar: (perfil: PerfilMapeo, exploracion: Exploracion, relaciones: Relacion[]) =>
    con<{ perfil: PerfilMapeo; validacion: ValidacionPerfil }>(
      `/integracion/perfiles/${perfil.id}`,
      'PUT',
      { relaciones, ...esquemaDe(perfil, exploracion) },
    ),

  sincronizar: () => con<ResultadoSincronizacion>('/integracion/planilla/sincronizar', 'POST'),

  versionApi: () => con<{ versionPlanilla: number }>('/integracion/simulacion'),
  fijarVersionApi: (versionPlanilla: 1 | 2) =>
    con<{ versionPlanilla: number }>('/integracion/simulacion', 'PUT', { versionPlanilla }),
}
