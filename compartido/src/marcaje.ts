/**
 * Motor de lecturas del marcaje por escaneo:
 *
 *   [QR trabajador] → [SKU jaba] → [SKU jaba] → … → [QR siguiente trabajador] → …
 *
 * Cada jaba lleva el mismo SKU pegado en ambos lados, así que un SKU cuenta una sola vez.
 * Es lógica pura: recibe el estado y una lectura, y devuelve el nuevo estado y el resultado
 * (lo que la pantalla muestra y lo que se registra en el log).
 */
import type { ContextoLabor, FechaHora, Id, Jaba, OrigenLectura, Trabajador } from './tipos'

export interface ConfigLectura {
  /** Expresión regular que reconoce un SKU de jaba (p. ej. `^J-\d{6}$`). */
  patronSku: string
  /** Expresión regular que reconoce el identificador del trabajador (DNI, código…). */
  patronTrabajador: string
  /**
   * Minutos máximos desde la última lectura válida para seguir sumando jabas al mismo
   * trabajador. `null` = sin límite. (Pendiente de definir el valor por defecto.)
   */
  minutosMaxGrupo: number | null
}

export interface GrupoActual {
  trabajadorId: Id
  ultimaLectura: FechaHora
}

export interface EstadoMarcaje {
  contexto: ContextoLabor | null
  grupo: GrupoActual | null
  /** SKU → id del trabajador al que ya se le registró. Serializable para guardarlo. */
  skus: Record<string, Id>
}

export interface Lectura {
  texto: string
  fechaHora: FechaHora
  origen: OrigenLectura
}

export interface DependenciasLectura {
  config: ConfigLectura
  buscarTrabajador: (identificador: string) => Trabajador | undefined
  nuevoId: () => Id
}

export type MotivoRechazo =
  | 'sin-contexto'
  | 'formato-desconocido'
  | 'trabajador-no-encontrado'
  | 'trabajador-no-activo'
  | 'sin-trabajador'
  | 'grupo-vencido'
  | 'sku-de-otro-trabajador'

export type ResultadoLectura =
  | { tipo: 'trabajador'; trabajador: Trabajador; jabasRegistradas: number }
  | { tipo: 'jaba'; jaba: Jaba; jabasRegistradas: number }
  | { tipo: 'repetida'; sku: string }
  | { tipo: 'rechazada'; motivo: MotivoRechazo; texto: string }

export function estadoInicial(contexto: ContextoLabor | null = null): EstadoMarcaje {
  return { contexto, grupo: null, skus: {} }
}

/** Cambiar el contexto (lote, labor…) cierra el grupo actual, pero conserva los SKU leídos. */
export function cambiarContexto(estado: EstadoMarcaje, contexto: ContextoLabor): EstadoMarcaje {
  return { ...estado, contexto, grupo: null }
}

export type ClaseLectura = 'sku' | 'trabajador' | 'desconocida'

export function clasificarLectura(texto: string, config: ConfigLectura): ClaseLectura {
  if (new RegExp(config.patronSku).test(texto)) return 'sku'
  if (new RegExp(config.patronTrabajador).test(texto)) return 'trabajador'
  return 'desconocida'
}

export function contarJabasDe(estado: EstadoMarcaje, trabajadorId: Id): number {
  return Object.values(estado.skus).filter((id) => id === trabajadorId).length
}

export function procesarLectura(
  estado: EstadoMarcaje,
  lectura: Lectura,
  deps: DependenciasLectura,
): { estado: EstadoMarcaje; resultado: ResultadoLectura } {
  const texto = lectura.texto.trim()
  const rechazar = (motivo: MotivoRechazo) => ({
    estado,
    resultado: { tipo: 'rechazada' as const, motivo, texto },
  })

  if (!estado.contexto) return rechazar('sin-contexto')

  const clase = clasificarLectura(texto, deps.config)

  if (clase === 'desconocida') return rechazar('formato-desconocido')

  if (clase === 'trabajador') {
    const trabajador = deps.buscarTrabajador(texto)
    if (!trabajador) return rechazar('trabajador-no-encontrado')
    if (trabajador.estado !== 'activo') return rechazar('trabajador-no-activo')
    return {
      estado: {
        ...estado,
        grupo: { trabajadorId: trabajador.id, ultimaLectura: lectura.fechaHora },
      },
      resultado: {
        tipo: 'trabajador',
        trabajador,
        jabasRegistradas: contarJabasDe(estado, trabajador.id),
      },
    }
  }

  // Lectura de SKU
  const { grupo } = estado
  if (!grupo) return rechazar('sin-trabajador')
  if (grupoVencido(grupo, lectura.fechaHora, deps.config.minutosMaxGrupo)) {
    return {
      estado: { ...estado, grupo: null },
      resultado: { tipo: 'rechazada', motivo: 'grupo-vencido', texto },
    }
  }

  const propietario = estado.skus[texto]
  if (propietario !== undefined) {
    // Mismo SKU leído por el otro lado de la jaba (o dos veces): no suma.
    if (propietario === grupo.trabajadorId)
      return { estado, resultado: { tipo: 'repetida', sku: texto } }
    return rechazar('sku-de-otro-trabajador')
  }

  const jaba: Jaba = {
    ...estado.contexto,
    id: deps.nuevoId(),
    sku: texto,
    trabajadorId: grupo.trabajadorId,
    fechaHora: lectura.fechaHora,
    origen: lectura.origen,
    anulada: false,
  }
  const nuevoEstado: EstadoMarcaje = {
    ...estado,
    grupo: { ...grupo, ultimaLectura: lectura.fechaHora },
    skus: { ...estado.skus, [texto]: grupo.trabajadorId },
  }
  return {
    estado: nuevoEstado,
    resultado: {
      tipo: 'jaba',
      jaba,
      jabasRegistradas: contarJabasDe(nuevoEstado, grupo.trabajadorId),
    },
  }
}

function grupoVencido(grupo: GrupoActual, ahora: FechaHora, maxMinutos: number | null): boolean {
  if (maxMinutos === null) return false
  const transcurrido = (Date.parse(ahora) - Date.parse(grupo.ultimaLectura)) / 60_000
  return transcurrido > maxMinutos
}
