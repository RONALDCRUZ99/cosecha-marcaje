/**
 * Modelo canónico de la demo de cosecha. Es propio e independiente de cualquier ERP o API
 * externa: los datos de fuera llegan y salen a través de perfiles de mapeo.
 */
import type { Centimos } from './dinero'

export type Id = string
/** Fecha calendario en formato `AAAA-MM-DD`. */
export type Fecha = string
/** Fecha y hora en ISO 8601 (`2026-12-05T07:30:00`). */
export type FechaHora = string

// ── Usuarios demo ─────────────────────────────────────────────────────────────

export type Rol = 'admin' | 'campo'

export interface Usuario {
  id: Id
  usuario: string
  nombre: string
  rol: Rol
}

// ── Catálogos (en un sistema real vienen de la API de planilla) ──────────────

export interface Fundo {
  id: Id
  nombre: string
}

export interface CentroCosto {
  id: Id
  codigo: string
  nombre: string
}

export interface Lote {
  id: Id
  nombre: string
  fundoId: Id
  /** Centros de costo asociados; el primero es el que se propone por defecto. */
  centroCostoIds: Id[]
  cultivo?: string
}

export interface Actividad {
  id: Id
  nombre: string
  /** En la demo solo la actividad de cosecha está habilitada. */
  habilitada: boolean
}

export interface Labor {
  id: Id
  nombre: string
  actividadId: Id
}

export interface TipoPlanilla {
  id: Id
  nombre: string
}

// ── Trabajadores ─────────────────────────────────────────────────────────────

export type TipoPago = 'destajo' | 'jornal' | 'mixto'
export type EstadoTrabajador = 'activo' | 'cesado' | 'vacaciones'

export interface Trabajador {
  id: Id
  /**
   * Valor que trae el QR del fotocheck. Según la data de planilla puede ser el DNI, el
   * código de trabajador u otro documento: se elige en Configuración.
   */
  identificador: string
  nombre: string
  estado: EstadoTrabajador
  tipoPlanillaId: Id
  tipoPago: TipoPago
  /** Actividad habitual según la planilla (sirve para filtrar al personal de cosecha). */
  actividadHabitualId?: Id
  fechaIngreso?: Fecha
}

// ── Parámetros de pago (montos en céntimos) ──────────────────────────────────

export interface ParametrosPago {
  /** Destajo: pago por cada jaba. */
  tarifaJaba: Centimos
  /** Jornal: pago por hora trabajada. */
  tarifaHora: Centimos
  /** Meta de jabas por trabajador y día (usada por el pago mixto). */
  metaJabasDia: number
  /** Mixto: bono por cada jaba por encima de la meta del día. */
  bonoJabaSobreMeta: Centimos
}

// ── Registro en campo ────────────────────────────────────────────────────────

/**
 * Lo que el usuario de campo elige en "Inicio de labor" antes de escanear. Queda fijo para
 * todas las lecturas hasta que se cambie, y se copia en cada jaba.
 */
export interface ContextoLabor {
  fecha: Fecha
  fundoId: Id
  loteId: Id
  centroCostoId: Id
  actividadId: Id
  laborId: Id
  usuarioId: Id
  dispositivo: string
}

export type OrigenLectura = 'qr' | 'manual'

/** Una fila por jaba: el SKU es único y la jaba pertenece a un solo trabajador. */
export interface Jaba extends ContextoLabor {
  id: Id
  sku: string
  trabajadorId: Id
  fechaHora: FechaHora
  origen: OrigenLectura
  anulada: boolean
  motivoAnulacion?: string
}

export interface RegistroHoras {
  trabajadorId: Id
  fecha: Fecha
  minutos: number
}

export interface ParteDiario {
  fecha: Fecha
  loteId: Id
  centroCostoId: Id
  personas: number
  jabasEstimadas: number
  encargadoId: Id
}

// ── Log de eventos ───────────────────────────────────────────────────────────

export type TipoEvento =
  | 'inicio-sesion'
  | 'inicio-sesion-fallido'
  | 'datos-restaurados'
  | 'sincronizacion-planilla'
  | 'perfil-actualizado'
  | 'configuracion-integracion'
  | 'lote-campo'
  | 'reporte-creado'
  | 'reporte-anulado'
  | 'envio-erp'
  | 'configuracion-actualizada'
  | 'lectura-trabajador'
  | 'lectura-jaba'
  | 'lectura-repetida'
  | 'lectura-rechazada'
  | 'jaba-anulada'
  | 'envio-reporte'

export interface EventoLog {
  id: Id
  fechaHora: FechaHora
  tipo: TipoEvento
  /** `null` cuando no hay usuario identificado (p. ej. un ingreso fallido). */
  usuarioId: Id | null
  dispositivo: string
  detalle: Record<string, string | number | boolean | null>
}
