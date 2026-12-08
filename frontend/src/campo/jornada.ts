/**
 * La jornada de campo tal como vive en el dispositivo: lugar de trabajo elegido, estado del
 * marcaje, jabas, horas, partes y anulaciones, cada cosa con su estado de envío.
 *
 * El dispositivo trabaja sin conexión: todo se guarda aquí primero y se envía en «lotes»
 * cuando hay señal. Un lote que no se supo si llegó se reenvía IDÉNTICO (mismo idLote y
 * mismo contenido): el servidor lo reconoce y no duplica nada.
 *
 * Lógica pura (sin Vue ni almacenamiento) para poder probarla.
 */
import { estadoInicial, type EstadoMarcaje } from '@compartido/marcaje'
import type { ContextoLabor, EventoLog, Fecha, Id, Jaba, TipoEvento } from '@compartido/tipos'

/** Lugar y labor elegidos, con sus nombres para mostrarlos sin conexión. */
export interface ContextoCampo extends ContextoLabor {
  nombres: { fundo: string; lote: string; centroCosto: string; actividad: string; labor: string }
}

export type EstadoEnvio =
  | { estado: 'pendiente' }
  | { estado: 'enviando'; idLote: string }
  | { estado: 'enviada' }
  | { estado: 'rechazada'; motivo: string }

export interface JabaLocal extends Jaba {
  envio: EstadoEnvio
}

export interface HorasLocal {
  trabajadorId: Id
  fecha: Fecha
  ingreso: string
  salida: string
  minutos: number
  envio: EstadoEnvio
}

export interface ParteLocal {
  fecha: Fecha
  loteId: Id
  centroCostoId: Id
  personas: number
  jabasEstimadas: number
  envio: EstadoEnvio
}

export interface AnulacionLocal {
  jabaId: Id
  motivo: string
  envio: EstadoEnvio
}

export interface EventoLocal {
  id: string
  tipo: TipoEvento
  fechaHora: string
  detalle: EventoLog['detalle']
  envio: EstadoEnvio
}

export interface LoteCampo {
  idLote: string
  dispositivo: string
  jabas: Pick<
    Jaba,
    | 'id'
    | 'sku'
    | 'trabajadorId'
    | 'fecha'
    | 'fechaHora'
    | 'fundoId'
    | 'loteId'
    | 'centroCostoId'
    | 'actividadId'
    | 'laborId'
    | 'origen'
  >[]
  horas: { trabajadorId: Id; fecha: Fecha; minutos: number }[]
  partes: Omit<ParteLocal, 'envio'>[]
  anulaciones: { jabaId: Id; motivo: string }[]
  eventos: { tipo: TipoEvento; fechaHora: string; detalle: EventoLog['detalle'] }[]
}

export interface ResultadoLote {
  idLote: string
  duplicado: boolean
  aceptadas: Record<'jabas' | 'horas' | 'partes' | 'anulaciones' | 'eventos', number>
  repetidas: number
  rechazos: {
    tipo: 'jaba' | 'horas' | 'parte' | 'anulacion' | 'evento'
    id: string
    motivo: string
  }[]
}

export interface Jornada {
  version: 1
  fecha: Fecha
  contexto: ContextoCampo | null
  marcaje: EstadoMarcaje
  jabas: JabaLocal[]
  horas: HorasLocal[]
  partes: ParteLocal[]
  anulaciones: AnulacionLocal[]
  eventos: EventoLocal[]
  /** Lote armado y aún sin respuesta: se reenvía tal cual. */
  envioEnCurso: LoteCampo | null
  ultimoEnvio: { fechaHora: string; ok: boolean; mensaje: string } | null
}

const PENDIENTE: EstadoEnvio = { estado: 'pendiente' }

export function jornadaNueva(fecha: Fecha): Jornada {
  return {
    version: 1,
    fecha,
    contexto: null,
    marcaje: estadoInicial(),
    jabas: [],
    horas: [],
    partes: [],
    anulaciones: [],
    eventos: [],
    envioEnCurso: null,
    ultimoEnvio: null,
  }
}

/**
 * Al abrir la app otro día: se empieza de cero, pero lo que aún no llegó al servidor se
 * conserva para enviarlo (nunca se pierde un registro por cambiar de día).
 */
export function alDia(j: Jornada, hoy: Fecha): Jornada {
  if (j.fecha === hoy) return j
  const sinEnviar = <T extends { envio: EstadoEnvio }>(lista: T[]) =>
    lista.filter((x) => x.envio.estado === 'pendiente' || x.envio.estado === 'enviando')
  return {
    ...jornadaNueva(hoy),
    jabas: sinEnviar(j.jabas),
    horas: sinEnviar(j.horas),
    partes: sinEnviar(j.partes),
    anulaciones: sinEnviar(j.anulaciones),
    eventos: sinEnviar(j.eventos),
    envioEnCurso: j.envioEnCurso,
    ultimoEnvio: j.ultimoEnvio,
  }
}

// ── Registro local ──────────────────────────────────────────────────────────

export function conJaba(j: Jornada, jaba: Jaba): Jornada {
  return { ...j, jabas: [...j.jabas, { ...jaba, envio: PENDIENTE }] }
}

/**
 * Deshacer una jaba: si aún no salió del equipo, se quita sin rastro; si ya se envió, se
 * pide anularla con motivo (el servidor no borra: marca).
 */
export function deshacerJaba(j: Jornada, jabaId: Id, motivo: string): Jornada {
  const jaba = j.jabas.find((x) => x.id === jabaId)
  if (!jaba || jaba.anulada) return j
  if (jaba.envio.estado === 'pendiente' || jaba.envio.estado === 'rechazada') {
    const skus = { ...j.marcaje.skus }
    delete skus[jaba.sku]
    return {
      ...j,
      marcaje: { ...j.marcaje, skus },
      jabas: j.jabas.filter((x) => x.id !== jabaId),
    }
  }
  return {
    ...j,
    jabas: j.jabas.map((x) =>
      x.id === jabaId ? { ...x, anulada: true, motivoAnulacion: motivo } : x,
    ),
    anulaciones: [...j.anulaciones, { jabaId, motivo, envio: PENDIENTE }],
  }
}

export function conHoras(j: Jornada, h: Omit<HorasLocal, 'envio'>): Jornada {
  const resto = j.horas.filter((x) => !(x.trabajadorId === h.trabajadorId && x.fecha === h.fecha))
  return { ...j, horas: [...resto, { ...h, envio: PENDIENTE }] }
}

export function conParte(j: Jornada, p: Omit<ParteLocal, 'envio'>): Jornada {
  const resto = j.partes.filter((x) => !(x.fecha === p.fecha && x.loteId === p.loteId))
  return { ...j, partes: [...resto, { ...p, envio: PENDIENTE }] }
}

export function conEvento(j: Jornada, e: Omit<EventoLocal, 'envio'>, maximo = 300): Jornada {
  // Los eventos ya enviados no hace falta guardarlos para siempre.
  const vigentes = j.eventos.filter((x) => x.envio.estado !== 'enviada').slice(-maximo)
  return { ...j, eventos: [...vigentes, { ...e, envio: PENDIENTE }] }
}

/** Jabas del día que cuentan (no anuladas) de un trabajador. */
export function jabasDe(j: Jornada, trabajadorId: Id): number {
  return j.jabas.filter((x) => x.trabajadorId === trabajadorId && !x.anulada && x.fecha === j.fecha)
    .length
}

// ── Cola de envío ───────────────────────────────────────────────────────────

const esPendiente = (x: { envio: EstadoEnvio }) => x.envio.estado === 'pendiente'

export function cuentaPendiente(j: Jornada): number {
  const n = (l: { envio: EstadoEnvio }[]) =>
    l.filter((x) => x.envio.estado === 'pendiente' || x.envio.estado === 'enviando').length
  return n(j.jabas) + n(j.horas) + n(j.partes) + n(j.anulaciones)
}

export function hayQueEnviar(j: Jornada): boolean {
  return (
    j.envioEnCurso !== null ||
    [j.jabas, j.horas, j.partes, j.anulaciones, j.eventos].some((l) => l.some(esPendiente))
  )
}

/**
 * Arma el siguiente lote. Si hay uno en curso (enviado sin respuesta), lo devuelve tal cual
 * para reenviarlo; si no, toma lo pendiente y lo marca «enviando» con un idLote nuevo.
 */
export function siguienteLote(
  j: Jornada,
  idLote: string,
  dispositivo: string,
): { jornada: Jornada; lote: LoteCampo } | null {
  if (j.envioEnCurso) return { jornada: j, lote: j.envioEnCurso }
  if (!hayQueEnviar(j)) return null
  const enviando: EstadoEnvio = { estado: 'enviando', idLote }
  const marcar = <T extends { envio: EstadoEnvio }>(l: T[]) =>
    l.map((x) => (esPendiente(x) ? { ...x, envio: enviando } : x))

  const lote: LoteCampo = {
    idLote,
    dispositivo,
    jabas: j.jabas.filter(esPendiente).map((x) => ({
      id: x.id,
      sku: x.sku,
      trabajadorId: x.trabajadorId,
      fecha: x.fecha,
      fechaHora: x.fechaHora,
      fundoId: x.fundoId,
      loteId: x.loteId,
      centroCostoId: x.centroCostoId,
      actividadId: x.actividadId,
      laborId: x.laborId,
      origen: x.origen,
    })),
    horas: j.horas
      .filter(esPendiente)
      .map(({ trabajadorId, fecha, minutos }) => ({ trabajadorId, fecha, minutos })),
    partes: j.partes.filter(esPendiente).map(({ envio: _e, ...p }) => p),
    anulaciones: j.anulaciones
      .filter(esPendiente)
      .map(({ jabaId, motivo }) => ({ jabaId, motivo })),
    eventos: j.eventos
      .filter(esPendiente)
      .slice(0, 500)
      .map(({ tipo, fechaHora, detalle }) => ({ tipo, fechaHora, detalle })),
  }
  const enLote = new Set(lote.eventos.length ? j.eventos.filter(esPendiente).slice(0, 500) : [])
  return {
    lote,
    jornada: {
      ...j,
      jabas: marcar(j.jabas),
      horas: marcar(j.horas),
      partes: marcar(j.partes),
      anulaciones: marcar(j.anulaciones),
      eventos: j.eventos.map((e) => (enLote.has(e) ? { ...e, envio: enviando } : e)),
      envioEnCurso: lote,
    },
  }
}

/** Aplica la respuesta del servidor a lo que viajó en ese lote. */
export function aplicarResultado(j: Jornada, r: ResultadoLote, ahora: string): Jornada {
  const rechazo = (tipo: ResultadoLote['rechazos'][number]['tipo'], id: string) =>
    r.rechazos.find((x) => x.tipo === tipo && x.id === id)?.motivo
  const resolver = <T extends { envio: EstadoEnvio }>(
    l: T[],
    tipo: ResultadoLote['rechazos'][number]['tipo'],
    id: (x: T) => string,
  ) =>
    l.map((x) => {
      if (x.envio.estado !== 'enviando' || x.envio.idLote !== r.idLote) return x
      const motivo = rechazo(tipo, id(x))
      const envio: EstadoEnvio = motivo ? { estado: 'rechazada', motivo } : { estado: 'enviada' }
      return { ...x, envio }
    })

  const n = r.rechazos.length
  return {
    ...j,
    jabas: resolver(j.jabas, 'jaba', (x) => x.id),
    horas: resolver(j.horas, 'horas', (x) => `${x.trabajadorId}|${x.fecha}`),
    partes: resolver(j.partes, 'parte', (x) => `${x.fecha}|${x.loteId}`),
    anulaciones: resolver(j.anulaciones, 'anulacion', (x) => x.jabaId),
    eventos: resolver(j.eventos, 'evento', (x) => x.tipo),
    envioEnCurso: j.envioEnCurso?.idLote === r.idLote ? null : j.envioEnCurso,
    ultimoEnvio: {
      fechaHora: ahora,
      ok: n === 0,
      mensaje: n === 0 ? 'Todo llegó al servidor' : `${n} registro(s) rechazado(s) por el servidor`,
    },
  }
}

/** Fallo de red o del servidor: el lote queda en curso y se reintenta igual. */
export function conFalloDeEnvio(j: Jornada, mensaje: string, ahora: string): Jornada {
  return { ...j, ultimoEnvio: { fechaHora: ahora, ok: false, mensaje } }
}

/** Espera antes del siguiente intento: 15 s, 30 s, 1 min… hasta 5 min. */
export function esperaReintento(intentos: number): number {
  return Math.min(15_000 * 2 ** Math.max(intentos - 1, 0), 300_000)
}
