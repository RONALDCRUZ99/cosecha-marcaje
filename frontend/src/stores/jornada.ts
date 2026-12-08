/**
 * Jornada de campo en el dispositivo: se guarda en el equipo (funciona sin conexión), usa
 * la planilla y los catálogos guardados la última vez y envía lo registrado en lotes, con
 * reintentos, cuando hay señal. La lógica está en `@/campo/jornada` (pura y probada).
 */
import { computed, ref, watch } from 'vue'
import { defineStore } from 'pinia'
import {
  cambiarContexto,
  procesarLectura,
  type ConfigLectura,
  type ResultadoLectura,
} from '@compartido/marcaje'
import type { Actividad, Fecha, Labor, Trabajador } from '@compartido/tipos'
import { api, ErrorApi } from '@/api/cliente'
import type { Catalogos as CatalogosAdmin } from '@/api/admin'
import {
  alDia,
  aplicarResultado,
  conEvento,
  conFalloDeEnvio,
  conHoras,
  conJaba,
  conParte,
  cuentaPendiente,
  deshacerJaba,
  esperaReintento,
  hayQueEnviar,
  jornadaNueva,
  siguienteLote,
  type ContextoCampo,
  type HorasLocal,
  type Jornada,
  type ParteLocal,
  type ResultadoLote,
} from '@/campo/jornada'
import type { FuenteLectura } from '@/lector/lectorCodigos'
import { useSesion } from './sesion'

export type CatalogosCampo = CatalogosAdmin & { actividades: Actividad[]; labores: Labor[] }

export interface ConfigCampo {
  lectura: ConfigLectura
  metaJabasDia: number
  fechaServidor?: string
}

/** Lecturas de la pantalla de marcaje (no se guardan: son la confirmación del momento). */
export interface LecturaReciente {
  id: number
  fechaHora: string
  resultado: ResultadoLectura | { tipo: 'deshecha'; sku: string }
}

interface Cache {
  catalogos: CatalogosCampo | null
  trabajadores: Trabajador[]
  config: ConfigCampo | null
  actualizado: string | null
}

/** Fecha local del equipo (`AAAA-MM-DD`). */
export const hoyLocal = (): Fecha => new Date().toLocaleDateString('en-CA')
/** Fecha y hora local sin zona (`AAAA-MM-DDTHH:MM:SS`), como la registra el campo. */
export const ahoraLocal = () => {
  const d = new Date()
  return `${hoyLocal()}T${d.toTimeString().slice(0, 8)}`
}

function leer<T>(clave: string, porDefecto: T): T {
  try {
    const texto = localStorage.getItem(clave)
    return texto ? (JSON.parse(texto) as T) : porDefecto
  } catch {
    return porDefecto
  }
}

function escribir(clave: string, valor: unknown) {
  try {
    localStorage.setItem(clave, JSON.stringify(valor))
  } catch {
    // Sin almacenamiento: la jornada dura lo que la pestaña. Se avisa en Resumen.
  }
}

function idDispositivo(): string {
  const clave = 'picklog:dispositivo'
  let id = leer<string | null>(clave, null)
  if (!id) {
    id = `web-${Math.random().toString(36).slice(2, 8)}`
    escribir(clave, id)
  }
  return id
}

const nuevoId = () =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`

export const useJornada = defineStore('jornada', () => {
  const sesion = useSesion()
  const usuarioId = computed(() => sesion.usuario?.id ?? 'anonimo')
  const claveJornada = computed(() => `picklog:jornada:${usuarioId.value}`)
  const dispositivo = idDispositivo()

  const jornada = ref<Jornada>(
    alDia(leer(claveJornada.value, jornadaNueva(hoyLocal())), hoyLocal()),
  )
  const cache = ref<Cache>(
    leer<Cache>('picklog:cache', {
      catalogos: null,
      trabajadores: [],
      config: null,
      actualizado: null,
    }),
  )
  const cargando = ref(false)
  const errorDatos = ref('')
  const enLinea = ref(typeof navigator === 'undefined' ? true : navigator.onLine)
  const sincronizando = ref(false)
  const intentos = ref(0)
  /** Jabas registradas en esta pantalla, en orden: lo que «Deshacer» puede quitar. */
  const recientes = ref<string[]>([])
  const lecturas = ref<LecturaReciente[]>([])
  let secuencia = 0
  const anotar = (resultado: LecturaReciente['resultado']) => {
    lecturas.value = [
      { id: ++secuencia, fechaHora: ahoraLocal(), resultado },
      ...lecturas.value,
    ].slice(0, 8)
  }

  watch(jornada, (j) => escribir(claveJornada.value, j), { deep: true })
  watch(cache, (c) => escribir('picklog:cache', c), { deep: true })

  const trabajadores = computed(() => cache.value.trabajadores)
  const porIdentificador = computed(
    () => new Map(trabajadores.value.map((t) => [t.identificador, t])),
  )
  const porId = computed(() => new Map(trabajadores.value.map((t) => [t.id, t])))
  const catalogos = computed(() => cache.value.catalogos)
  const config = computed(() => cache.value.config)
  const contexto = computed(() => jornada.value.contexto)
  const pendientes = computed(() => cuentaPendiente(jornada.value))
  const jabasHoy = computed(() =>
    jornada.value.jabas.filter((j) => j.fecha === jornada.value.fecha && !j.anulada),
  )

  /** Trae planilla, catálogos y configuración; sin conexión usa lo guardado. */
  async function refrescar() {
    cargando.value = true
    errorDatos.value = ''
    try {
      const [cat, trab, conf] = await Promise.all([
        api<CatalogosCampo>('/api/catalogos', { token: sesion.token }),
        api<Trabajador[]>('/api/trabajadores', { token: sesion.token }),
        api<ConfigCampo>('/api/campo/configuracion', { token: sesion.token }),
      ])
      cache.value = { catalogos: cat, trabajadores: trab, config: conf, actualizado: ahoraLocal() }
    } catch (e) {
      if (!cache.value.actualizado) {
        errorDatos.value =
          e instanceof ErrorApi ? e.message : 'No se pudieron cargar la planilla y los catálogos.'
      }
    } finally {
      cargando.value = false
    }
  }

  function fijarContexto(c: Omit<ContextoCampo, 'fecha' | 'usuarioId' | 'dispositivo'>) {
    const completo: ContextoCampo = {
      ...c,
      fecha: jornada.value.fecha,
      usuarioId: usuarioId.value,
      dispositivo,
    }
    jornada.value = {
      ...jornada.value,
      contexto: completo,
      marcaje: cambiarContexto(jornada.value.marcaje, completo),
    }
    recientes.value = []
  }

  /** Procesa una lectura de cualquier fuente y la deja registrada en el equipo. */
  function leerCodigo(texto: string, fuente: FuenteLectura): ResultadoLectura | null {
    const conf = config.value
    if (!conf) return null
    const fechaHora = ahoraLocal()
    const { estado, resultado } = procesarLectura(
      { ...jornada.value.marcaje, contexto: jornada.value.contexto },
      { texto, fechaHora, origen: fuente === 'manual' ? 'manual' : 'qr' },
      {
        config: conf.lectura,
        buscarTrabajador: (id) => porIdentificador.value.get(id),
        nuevoId,
      },
    )
    let j: Jornada = { ...jornada.value, marcaje: estado }
    if (resultado.tipo === 'jaba') {
      j = conJaba(j, resultado.jaba)
      recientes.value = [...recientes.value, resultado.jaba.id]
    }
    if (resultado.tipo !== 'jaba') {
      j = conEvento(j, {
        id: nuevoId(),
        fechaHora,
        tipo:
          resultado.tipo === 'trabajador'
            ? 'lectura-trabajador'
            : resultado.tipo === 'repetida'
              ? 'lectura-repetida'
              : 'lectura-rechazada',
        detalle: {
          texto,
          fuente,
          ...(resultado.tipo === 'rechazada' ? { motivo: resultado.motivo } : {}),
          ...(resultado.tipo === 'trabajador' ? { trabajadorId: resultado.trabajador.id } : {}),
        },
      })
    }
    jornada.value = j
    anotar(resultado)
    programarEnvio()
    return resultado
  }

  /** Quita la última jaba registrada en esta pantalla (o la anula si ya se envió). */
  function deshacer(): string | null {
    const id = recientes.value.at(-1)
    if (!id) return null
    const jaba = jornada.value.jabas.find((x) => x.id === id)
    jornada.value = deshacerJaba(jornada.value, id, 'Deshecha en campo por el encargado')
    recientes.value = recientes.value.slice(0, -1)
    if (jaba) anotar({ tipo: 'deshecha', sku: jaba.sku })
    programarEnvio()
    return jaba?.sku ?? null
  }

  function guardarHoras(h: Omit<HorasLocal, 'envio' | 'fecha'>) {
    jornada.value = conHoras(jornada.value, { ...h, fecha: jornada.value.fecha })
    programarEnvio()
  }

  function guardarParte(p: Omit<ParteLocal, 'envio' | 'fecha'>) {
    jornada.value = conParte(jornada.value, { ...p, fecha: jornada.value.fecha })
    programarEnvio()
  }

  // ── Envío ─────────────────────────────────────────────────────────────────

  let temporizador: ReturnType<typeof setTimeout> | undefined
  function programarEnvio(ms = 2500) {
    clearTimeout(temporizador)
    temporizador = setTimeout(() => void sincronizar(), ms)
  }

  async function sincronizar(): Promise<void> {
    if (sincronizando.value || !enLinea.value || !sesion.token) return
    sincronizando.value = true
    try {
      for (let vuelta = 0; vuelta < 5 && hayQueEnviar(jornada.value); vuelta++) {
        const siguiente = siguienteLote(jornada.value, nuevoId(), dispositivo)
        if (!siguiente) break
        jornada.value = siguiente.jornada
        try {
          const r = await api<ResultadoLote>('/api/campo/lotes', {
            metodo: 'POST',
            cuerpo: siguiente.lote,
            token: sesion.token,
          })
          jornada.value = aplicarResultado(jornada.value, r, ahoraLocal())
          intentos.value = 0
        } catch (e) {
          const estado = e instanceof ErrorApi ? e.estado : 0
          const mensaje = e instanceof ErrorApi ? e.message : 'No se pudo enviar.'
          if (estado >= 400 && estado < 500 && estado !== 401 && estado !== 408 && estado !== 429) {
            // El servidor no acepta el lote tal como está: reintentarlo no lo arreglaría.
            jornada.value = aplicarResultado(
              jornada.value,
              {
                idLote: siguiente.lote.idLote,
                duplicado: false,
                aceptadas: { jabas: 0, horas: 0, partes: 0, anulaciones: 0, eventos: 0 },
                repetidas: 0,
                rechazos: siguiente.lote.jabas.map((x) => ({
                  tipo: 'jaba' as const,
                  id: x.id,
                  motivo: mensaje,
                })),
              },
              ahoraLocal(),
            )
          } else {
            intentos.value++
            jornada.value = conFalloDeEnvio(jornada.value, mensaje, ahoraLocal())
            programarEnvio(esperaReintento(intentos.value))
          }
          break
        }
      }
    } finally {
      sincronizando.value = false
    }
  }

  if (typeof window !== 'undefined') {
    window.addEventListener('online', () => {
      enLinea.value = true
      intentos.value = 0
      programarEnvio(500)
    })
    window.addEventListener('offline', () => (enLinea.value = false))
  }

  /** Al cambiar de día (app abierta toda la noche) se empieza una jornada nueva. */
  function revisarDia() {
    const hoy = hoyLocal()
    if (jornada.value.fecha !== hoy) {
      jornada.value = alDia(jornada.value, hoy)
      recientes.value = []
    }
  }

  return {
    jornada,
    dispositivo,
    trabajadores,
    porId,
    catalogos,
    config,
    contexto,
    pendientes,
    jabasHoy,
    recientes,
    lecturas,
    cargando,
    errorDatos,
    enLinea,
    sincronizando,
    actualizado: computed(() => cache.value.actualizado),
    refrescar,
    fijarContexto,
    leerCodigo,
    deshacer,
    guardarHoras,
    guardarParte,
    sincronizar,
    programarEnvio,
    revisarDia,
  }
})
