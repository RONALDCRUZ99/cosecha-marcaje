/**
 * Llamadas del panel de administración al backend (con el token de la sesión).
 */
import type { FilaConciliacion } from '@compartido/conciliacion'
import type { Preplanilla } from '@compartido/preplanilla'
import type { EventoLog, Fecha, Trabajador } from '@compartido/tipos'
import { useSesion } from '@/stores/sesion'
import { api } from './cliente'

export interface ConfiguracionCosecha {
  parametrosPago: {
    tarifaJaba: number
    tarifaHora: number
    metaJabasDia: number
    bonoJabaSobreMeta: number
  }
  pesoPromedioKg: number
  toleranciaConciliacion: number
  lectura: { patronSku: string; patronTrabajador: string; minutosMaxGrupo: number | null }
}

export interface Tablero {
  fecha: Fecha
  fechasDisponibles: Fecha[]
  totales: {
    jabas: number
    kg: number
    trabajadores: number
    montoReferencial: number
    anuladas: number
  }
  meta: { jabasPorTrabajador: number; trabajadoresConMeta: number }
  porHora: { hora: number; jabas: number }[]
  ultimosDias: { fecha: Fecha; jabas: number }[]
  porFundo: { id: string; nombre: string; jabas: number; kg: number; trabajadores: number }[]
  porLote: {
    id: string
    nombre: string
    fundoId: string
    jabas: number
    kg: number
    trabajadores: number
    jabasEstimadas: number | null
    estado: 'ok' | 'revisar' | 'sin-parte'
    diferenciaPorcentaje: number | null
  }[]
  alertas: { lotesPorRevisar: number; trabajadoresSinHoras: number; lotesSinParte: number }
}

export type FilaConciliacionApi = FilaConciliacion & { loteNombre: string }

export type EstadoEnvio = 'pendiente' | 'enviado' | 'rechazado' | 'error' | 'requiere-revision'

export interface ResumenReporte {
  id: string
  desde: Fecha
  hasta: Fecha
  creado: string
  estado: 'vigente' | 'anulado'
  estadoEnvio: EstadoEnvio
  trabajadores: number
  jabas: number
  kg: number
  monto: number
  lineas: number
  advertencias: string[]
}

export interface EnvioErp {
  id: string
  reporteId: string
  estado: Exclude<EstadoEnvio, 'pendiente'>
  intentos: number
  envios: number
  registros: number
  mensaje: string
  errores: { campo: string; mensaje: string }[]
  respuesta?: unknown
  creado: string
  actualizado: string
}

export interface Catalogos {
  empresa: { id: string; nombre: string }
  fundos: { id: string; nombre: string }[]
  lotes: { id: string; nombre: string; fundoId: string; centroCostoIds: string[] }[]
  centrosCosto: { id: string; codigo: string; nombre: string }[]
  tiposPlanilla: { id: string; nombre: string }[]
}

function con<T>(ruta: string, metodo: 'GET' | 'POST' | 'PUT' = 'GET', cuerpo?: unknown) {
  return api<T>(ruta, { metodo, cuerpo, token: useSesion().token })
}

const rango = (desde: Fecha, hasta: Fecha) => `desde=${desde}&hasta=${hasta}`

export const panel = {
  tablero: (fecha?: Fecha) => con<Tablero>(`/api/admin/tablero${fecha ? `?fecha=${fecha}` : ''}`),
  conciliacion: (desde: Fecha, hasta: Fecha) =>
    con<FilaConciliacionApi[]>(`/api/admin/conciliacion?${rango(desde, hasta)}`),
  preplanilla: (desde: Fecha, hasta: Fecha) =>
    con<Preplanilla>(`/api/admin/preplanilla?${rango(desde, hasta)}`),
  reportes: () => con<ResumenReporte[]>('/api/admin/reportes'),
  crearReporte: (desde: Fecha, hasta: Fecha) =>
    con<{ id: string }>('/api/admin/reportes', 'POST', { desde, hasta }),
  anularReporte: (id: string) => con<ResumenReporte>(`/api/admin/reportes/${id}/anular`, 'POST'),
  enviarReporte: (id: string) => con<EnvioErp>(`/api/admin/reportes/${id}/enviar`, 'POST'),
  envios: () => con<EnvioErp[]>('/api/admin/envios'),
  trabajadores: () => con<Trabajador[]>('/api/trabajadores'),
  catalogos: () => con<Catalogos>('/api/catalogos'),
  configuracion: () => con<ConfiguracionCosecha>('/api/admin/configuracion'),
  guardarConfiguracion: (c: ConfiguracionCosecha) =>
    con<ConfiguracionCosecha>('/api/admin/configuracion', 'PUT', c),
  bitacora: (limite = 200) => con<EventoLog[]>(`/api/admin/bitacora?limite=${limite}`),
}
