<script setup lang="ts">
/**
 * Integración: el mapeador visual. Se carga la API, se infieren sus campos y tipos, y se unen
 * con los nuestros con líneas (estilo vista de modelo de Power BI). El semáforo de tipos, las
 * conversiones y las equivalencias se configuran aquí, sin programar; el perfil guardado lleva
 * la huella del esquema y avisa cuando la API cambia.
 */
import { computed, nextTick, onMounted, provide, ref, shallowRef, watch } from 'vue'
import { useRoute } from 'vue-router'
import {
  ConnectionMode,
  VueFlow,
  useVueFlow,
  type Connection,
  type Edge,
  type EdgeMouseEvent,
  type Node,
} from '@vue-flow/core'
import '@vue-flow/core/dist/style.css'
import {
  CircleAlert,
  CircleCheck,
  Info,
  Lightbulb,
  Maximize,
  Play,
  RefreshCw,
  Save,
  TriangleAlert,
  Undo2,
  ZoomIn,
  ZoomOut,
} from 'lucide-vue-next'
import type { Relacion } from '@compartido/mapeo/tipos'
import PlBoton from '@/componentes/PlBoton.vue'
import PlEstado from '@/componentes/PlEstado.vue'
import {
  integracion,
  type Exploracion,
  type RecursoPlanilla,
  type ResumenPerfil,
  type VistaPrevia,
} from '@/api/integracion'
import { ErrorApi } from '@/api/cliente'
import { fechaHora } from '@/utilidades/formato'
import EditorRelacion from './integracion/EditorRelacion.vue'
import NodoEsquema from './integracion/NodoEsquema.vue'
import { CLAVE_MAPEADOR, idConector, type CampoNodo, type DatosNodo } from './integracion/contexto'
import {
  cambiosRelevantes,
  conRelacion,
  desdeSugerencia,
  esMapeable,
  filasDestino,
  hayCambios,
  ordenarPorPareja,
  PRESENTACION_ESTADO,
  etiquetaLinea,
  resumenRelacion,
  sinRelacion,
  tipoLegible,
  validar,
  type EstadoCampo,
} from './integracion/mapeador'

// ── Datos ───────────────────────────────────────────────────────────────────

const ruta = useRoute()
const perfiles = ref<ResumenPerfil[]>([])
const recursos = ref<RecursoPlanilla[]>([])
const perfilId = ref('')
const exploracion = shallowRef<Exploracion | null>(null)
const relaciones = ref<Relacion[]>([])
const original = ref('')
const seleccion = ref<string | null>(null)
/** En pantallas angostas el lienzo no se lee bien: se empieza por la lista. */
const vista = ref<'lienzo' | 'lista'>(
  typeof matchMedia === 'function' && matchMedia('(max-width: 760px)').matches ? 'lista' : 'lienzo',
)

const cargando = ref(false)
const error = ref('')
const aviso = ref<{ tipo: 'ok' | 'error' | 'info'; texto: string } | null>(null)
const guardando = ref(false)
const sincronizando = ref(false)
const puedeSincronizar = ref(false)
const previa = shallowRef<VistaPrevia | null>(null)
const probando = ref(false)
const versionApi = ref(1)
const cambiandoVersion = ref(false)
/** Perfil al que se quiere pasar con cambios sin guardar (se confirma en la página). */
const perfilPendiente = ref<string | null>(null)

const perfil = computed(() => exploracion.value?.perfil ?? null)
const resumen = computed(() => perfiles.value.find((p) => p.id === perfilId.value))
const esSalida = computed(() => perfil.value?.direccion === 'salida')
const entradas = computed(() => perfiles.value.filter((p) => p.direccion === 'entrada'))
const salidas = computed(() => perfiles.value.filter((p) => p.direccion === 'salida'))

const sistemaOrigen = computed(() => (esSalida.value ? 'PickLog' : 'API de planilla'))
const sistemaDestino = computed(() => (esSalida.value ? 'API del ERP' : 'PickLog'))

onMounted(async () => {
  try {
    const [lista, planilla, version] = await Promise.all([
      integracion.perfiles(),
      integracion.planilla(),
      integracion.versionApi(),
    ])
    perfiles.value = lista
    recursos.value = planilla.configuracion.recursos
    versionApi.value = version.versionPlanilla
    // Enlace directo: ?perfil=…&campo=… abre ese perfil con el campo elegido.
    const pedido = typeof ruta?.query.perfil === 'string' ? ruta.query.perfil : ''
    perfilId.value = lista.some((p) => p.id === pedido) ? pedido : (lista[0]?.id ?? '')
    if (perfilId.value) await cargarApi()
    if (typeof ruta?.query.campo === 'string' && filasPorRuta.value.has(ruta.query.campo)) {
      seleccion.value = ruta.query.campo
    }
    if (ruta?.query.vista === 'lista') vista.value = 'lista'
  } catch (e) {
    error.value = e instanceof ErrorApi ? e.message : 'No se pudo cargar la integración.'
  }
})

/** «Cargar la API»: trae una muestra, infiere su esquema y lo compara con el perfil. */
async function cargarApi() {
  const p = resumen.value
  if (!p) return
  cargando.value = true
  error.value = ''
  previa.value = null
  try {
    const e = await integracion.explorar(p, recursos.value)
    exploracion.value = e
    relaciones.value = structuredClone(e.perfil.relaciones)
    original.value = JSON.stringify(e.perfil.relaciones)
    seleccion.value = null
    nodos.value = construirNodos(e)
    await nextTick()
    ajustar()
    // La vista previa se muestra de entrada: la muestra ya está cargada.
    void probar()
  } catch (e) {
    error.value = e instanceof ErrorApi ? e.message : 'No se pudo consultar la API.'
  } finally {
    cargando.value = false
  }
}

async function elegirPerfil(id: string) {
  if (sucio.value && id !== perfilId.value) {
    perfilPendiente.value = id
    return
  }
  perfilPendiente.value = null
  perfilId.value = id
  aviso.value = null
  puedeSincronizar.value = false
  await cargarApi()
}

async function descartarYCambiar() {
  const id = perfilPendiente.value
  original.value = JSON.stringify(relaciones.value)
  if (id) await elegirPerfil(id)
}

// ── Estado del mapeo (mismo motor que el backend) ───────────────────────────

const validacion = computed(() =>
  exploracion.value
    ? validar(exploracion.value.esquemaOrigen, exploracion.value.esquemaDestino, relaciones.value)
    : null,
)

const filas = computed(() =>
  exploracion.value && validacion.value
    ? filasDestino(
        exploracion.value.esquemaDestino,
        relaciones.value,
        validacion.value,
        exploracion.value.sugerencias,
      )
    : [],
)
const filasPorRuta = computed(() => new Map(filas.value.map((f) => [f.campo.ruta, f])))
const filaElegida = computed(() =>
  seleccion.value ? filasPorRuta.value.get(seleccion.value) : undefined,
)
const pendientes = computed(() => filas.value.filter((f) => f.sugerencia))

const cuenta = computed(() => {
  const c: Record<EstadoCampo, number> = { ok: 0, convertir: 0, error: 0, falta: 0, libre: 0 }
  for (const f of filas.value) c[f.estado]++
  return c
})

const cambios = computed(() => cambiosRelevantes(exploracion.value?.comparacion))
const apiCambio = computed(() => hayCambios(exploracion.value?.comparacion))
const sinCalibrar = computed(() =>
  esSalida.value ? !perfil.value?.huellaDestino : !perfil.value?.huellaOrigen,
)
const sucio = computed(() => JSON.stringify(relaciones.value) !== original.value)
const puedeGuardar = computed(
  () => !!validacion.value?.valido && (sucio.value || apiCambio.value || sinCalibrar.value),
)

// ── Lienzo ──────────────────────────────────────────────────────────────────

const ID_LIENZO = 'mapeador'
const { fitView, zoomIn, zoomOut } = useVueFlow(ID_LIENZO)

/** Encuadra el mapeo completo, sin agrandarlo más allá de su tamaño real. */
function ajustar() {
  setTimeout(() => void fitView({ padding: 0.06, maxZoom: 1 }), 60)
}

/** Alto del lienzo según el nodo más largo (44 px por campo), para no dejar aire vacío. */
const altoLienzo = computed(() => {
  const filasMax = Math.max(0, ...nodos.value.map((n) => n.data?.campos.length ?? 0))
  return Math.min(Math.max(filasMax * 44 + 150, 380), 920)
})

/**
 * Al elegir un campo desde la Lista o desde un aviso, el foco pasa al título del editor y se
 * lleva a la vista (en celular el editor queda debajo de la lista).
 */
async function abrirEditor(ruta: string) {
  seleccion.value = ruta
  await nextTick()
  const titulo = document.getElementById('editor-titulo')
  titulo?.focus({ preventScroll: true })
  titulo?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
}

// El área cambia de ancho al abrir o cerrar el editor: se vuelve a encuadrar.
watch(
  () => seleccion.value === null,
  () => ajustar(),
)
/** shallowRef: el tipo de nodo de Vue Flow es demasiado profundo para desenvolverlo. */
const nodos = shallowRef<Node<DatosNodo>[]>([])

/** Campos del lado externo que el perfil usaba y la API ya no trae. */
function fantasmas(e: Exploracion, lado: 'origen' | 'destino'): CampoNodo[] {
  const anterior = lado === 'origen' ? e.perfil.esquemaOrigen : e.perfil.esquemaDestino
  const eliminados = new Set(e.comparacion?.eliminados ?? [])
  return anterior.campos
    .filter((c) => eliminados.has(c.ruta))
    .map((c) => ({ ...c, fantasma: true }))
}

function construirNodos(e: Exploracion): Node<DatosNodo>[] {
  const salida = e.perfil.direccion === 'salida'
  const recurso = recursos.value.find((r) => r.perfilId === e.perfil.id)
  // El lado propio (PickLog) mantiene su orden; el lado de la API se ordena según con qué
  // campo nuestro se une (o se sugiere unir), para que las líneas no se crucen.
  const parejas = [
    ...relaciones.value.map((r) => ({ origen: r.origen, destino: r.destino })),
    ...e.sugerencias,
  ]
  const posicion = (campos: CampoNodo[]) => new Map(campos.map((c, i) => [c.ruta, i]))
  let camposOrigen: CampoNodo[] = [
    ...e.esquemaOrigen.campos,
    ...(salida ? [] : fantasmas(e, 'origen')),
  ]
  let camposDestino: CampoNodo[] = [
    ...e.esquemaDestino.campos,
    ...(salida ? fantasmas(e, 'destino') : []),
  ]
  if (salida) {
    const pos = posicion(camposOrigen)
    camposDestino = ordenarPorPareja(camposDestino, (ruta) => {
      const p = parejas.find((x) => x.destino === ruta && x.origen !== undefined)
      return p?.origen === undefined ? undefined : pos.get(p.origen)
    })
  } else {
    const pos = posicion(camposDestino)
    camposOrigen = ordenarPorPareja(camposOrigen, (ruta) => {
      const indices = parejas
        .filter((x) => x.origen === ruta)
        .map((x) => pos.get(x.destino))
        .filter((x): x is number => x !== undefined)
      return indices.length ? Math.min(...indices) : undefined
    })
  }
  return [
    {
      id: 'origen',
      type: 'esquema',
      position: { x: 0, y: 0 },
      data: {
        lado: 'origen',
        titulo: salida ? 'PickLog · paquete de cosecha' : 'API de planilla',
        subtitulo: salida ? 'modelo canónico' : `GET /${recurso?.ruta ?? e.perfil.recurso}`,
        externo: !salida,
        campos: camposOrigen,
      },
    },
    {
      id: 'destino',
      type: 'esquema',
      // 300 px de nodo + 200 px de aire: caben las etiquetas cortas sin tocar conectores, y el
      // lienzo sigue legible (zoom cercano a 1) con el editor abierto a 1440 px.
      position: { x: 500, y: 0 },
      data: {
        lado: 'destino',
        titulo: salida ? 'API del ERP' : `PickLog · ${e.perfil.nombre.split('→')[1]?.trim() ?? ''}`,
        subtitulo: salida ? `POST /${e.perfil.recurso}` : 'modelo canónico',
        externo: salida,
        campos: camposDestino,
      },
    },
  ]
}

const camposDe = (id: 'origen' | 'destino') =>
  nodos.value.find((n) => n.id === id)?.data?.campos ?? []

/** Fondo del chip de la etiqueta: el tinte de su estado, como en el resto de la app. */
const TINTE: Record<EstadoCampo, string> = {
  ok: 'var(--ok-fondo)',
  convertir: 'var(--repetida-fondo)',
  error: 'var(--rechazo-fondo)',
  falta: 'var(--rechazo-fondo)',
  libre: 'var(--cola-fondo)',
}

const COLOR: Record<EstadoCampo, string> = {
  ok: 'var(--ok)',
  convertir: 'var(--repetida)',
  error: 'var(--rechazo)',
  falta: 'var(--rechazo)',
  libre: 'var(--borde-campo)',
}

const aristas = computed<Edge[]>(() => {
  const origen = camposDe('origen')
  const destino = camposDe('destino')
  const lista: Edge[] = []
  for (const f of filas.value) {
    const d = destino.findIndex((c) => c.ruta === f.campo.ruta)
    if (d === -1) continue
    const elegida = seleccion.value === f.campo.ruta
    if (f.relacion?.origen !== undefined) {
      const o = origen.findIndex((c) => c.ruta === f.relacion?.origen)
      if (o !== -1) {
        const etiqueta = etiquetaLinea(f)
        // Lo que no es «compatible» se marca también con grosor y etiqueta, no solo con tono.
        const grosor = (f.estado === 'ok' ? 2 : 3) + (elegida ? 1.5 : 0)
        lista.push({
          id: `r:${f.campo.ruta}`,
          source: 'origen',
          target: 'destino',
          sourceHandle: idConector(o),
          targetHandle: idConector(d),
          data: { destino: f.campo.ruta },
          class: { 'arista--elegida': elegida },
          style: { stroke: COLOR[f.estado], strokeWidth: grosor },
          ...(etiqueta && !f.sugerencia
            ? {
                label: etiqueta,
                labelBgPadding: [7, 3] as [number, number],
                labelBgBorderRadius: 999,
                labelBgStyle: { fill: TINTE[f.estado] },
                labelStyle: { fill: COLOR[f.estado], fontWeight: 800, fontSize: '12px' },
              }
            : {}),
        })
      }
    }
    if (f.sugerencia) {
      const o = origen.findIndex((c) => c.ruta === f.sugerencia?.origen)
      if (o !== -1) {
        lista.push({
          id: `s:${f.campo.ruta}`,
          source: 'origen',
          target: 'destino',
          sourceHandle: idConector(o),
          targetHandle: idConector(d),
          data: { destino: f.campo.ruta },
          style: {
            stroke: 'var(--texto-2)',
            strokeWidth: elegida ? 3 : 1.5,
            strokeDasharray: '6 5',
          },
          label: 'sugerida',
          labelBgPadding: [6, 3] as [number, number],
          labelBgBorderRadius: 999,
          labelBgStyle: { fill: 'var(--fondo-hundido)' },
          labelStyle: { fill: 'var(--texto)', fontWeight: 700, fontSize: '12px' },
        })
      }
    }
  }
  return lista
})

function alConectar(c: Connection) {
  const origen = camposDe('origen')[Number(c.sourceHandle?.slice(1))]
  const destino = camposDe('destino')[Number(c.targetHandle?.slice(1))]
  if (!origen || !destino || origen.fantasma || destino.fantasma) return
  if (!esMapeable(origen) || !esMapeable(destino)) return
  const previa = relaciones.value.find((r) => r.destino === destino.ruta)
  relaciones.value = conRelacion(
    relaciones.value,
    previa?.origen === origen.ruta ? previa : { destino: destino.ruta, origen: origen.ruta },
  )
  seleccion.value = destino.ruta
}

function alTocarArista({ edge }: EdgeMouseEvent) {
  const destino = (edge.data as { destino?: string } | undefined)?.destino
  if (destino) seleccionarDestino(destino)
}

function seleccionarDestino(ruta: string) {
  seleccion.value = seleccion.value === ruta ? null : ruta
}

function seleccionarOrigen(ruta: string) {
  const unida = relaciones.value.find((r) => r.origen === ruta)
  if (unida) seleccion.value = unida.destino
}

provide(CLAVE_MAPEADOR, {
  filas: filasPorRuta,
  seleccion,
  origenesSeleccion: computed(() => {
    const f = filaElegida.value
    return new Set([f?.relacion?.origen, f?.sugerencia?.origen].filter((x): x is string => !!x))
  }),
  cambios,
  seleccionarDestino,
  seleccionarOrigen,
})

// ── Edición ─────────────────────────────────────────────────────────────────

function cambiarRelacion(nueva: Relacion | null) {
  const destino = seleccion.value
  if (!destino) return
  relaciones.value = nueva
    ? conRelacion(relaciones.value, nueva)
    : sinRelacion(relaciones.value, destino)
}

function usarSugerencia(destino: string) {
  const f = filasPorRuta.value.get(destino)
  if (!f?.sugerencia) return
  relaciones.value = conRelacion(relaciones.value, desdeSugerencia(f.sugerencia, f.relacion))
}

function usarTodas() {
  for (const f of pendientes.value) usarSugerencia(f.campo.ruta)
}

function descartar() {
  relaciones.value = JSON.parse(original.value) as Relacion[]
  previa.value = null
}

async function probar() {
  if (!perfil.value || !exploracion.value) return
  probando.value = true
  try {
    previa.value = await integracion.vistaPrevia(perfil.value, exploracion.value, relaciones.value)
  } catch (e) {
    aviso.value = { tipo: 'error', texto: e instanceof ErrorApi ? e.message : 'No se pudo probar.' }
  } finally {
    probando.value = false
  }
}

async function guardar() {
  if (!perfil.value || !exploracion.value) return
  guardando.value = true
  aviso.value = null
  try {
    const r = await integracion.guardar(perfil.value, exploracion.value, relaciones.value)
    exploracion.value = { ...exploracion.value, perfil: r.perfil, comparacion: undefined }
    original.value = JSON.stringify(relaciones.value)
    nodos.value = construirNodos(exploracion.value)
    perfiles.value = await integracion.perfiles()
    puedeSincronizar.value = !esSalida.value
    aviso.value = {
      tipo: 'ok',
      texto: `Perfil guardado: versión ${r.perfil.version}, con la huella del esquema actual de la API.`,
    }
  } catch (e) {
    aviso.value = {
      tipo: 'error',
      texto: e instanceof ErrorApi ? e.message : 'No se pudo guardar el perfil.',
    }
  } finally {
    guardando.value = false
  }
}

async function sincronizar() {
  sincronizando.value = true
  try {
    const r = await integracion.sincronizar()
    const guardados = r.trabajadores
      ? ` ${r.trabajadores.guardados} trabajadores de cosecha guardados.`
      : ''
    aviso.value = {
      tipo: r.estado === 'ok' ? 'ok' : r.estado === 'error' ? 'error' : 'info',
      texto: `${r.mensaje}.${guardados}`,
    }
    puedeSincronizar.value = false
  } catch (e) {
    aviso.value = {
      tipo: 'error',
      texto: e instanceof ErrorApi ? e.message : 'No se pudo sincronizar.',
    }
  } finally {
    sincronizando.value = false
  }
}

async function alternarVersion() {
  cambiandoVersion.value = true
  try {
    const r = await integracion.fijarVersionApi(versionApi.value === 1 ? 2 : 1)
    versionApi.value = r.versionPlanilla
    aviso.value = null
    if (!esSalida.value) await cargarApi()
  } catch (e) {
    aviso.value = {
      tipo: 'error',
      texto: e instanceof ErrorApi ? e.message : 'No se pudo cambiar.',
    }
  } finally {
    cambiandoVersion.value = false
  }
}

const ICONO_AVISO = { ok: CircleCheck, error: CircleAlert, info: Info }

/** Columnas de la vista previa de entrada: los campos de destino que tienen relación. */
const columnasPrevia = computed(() =>
  filas.value.filter((f) => f.relacion).map((f) => f.campo.ruta),
)

const minuscula = (t: string) => t.charAt(0).toLowerCase() + t.slice(1)

function valorCelda(v: unknown): string {
  if (v === undefined) return '—'
  if (v === null) return 'vacío'
  return typeof v === 'object' ? JSON.stringify(v) : String(v)
}

/** El paquete de salida es largo: se muestran sus primeras líneas de detalle. */
function recortar(valor: Record<string, unknown>): string {
  const copia: Record<string, unknown> = { ...valor }
  for (const [k, v] of Object.entries(copia)) {
    if (Array.isArray(v) && v.length > 2)
      copia[k] = [...v.slice(0, 2), `… y ${v.length - 2} líneas más`]
  }
  return JSON.stringify(copia, null, 2)
}
</script>

<template>
  <div class="pagina">
    <header class="pagina-cabecera">
      <div>
        <h1>Integración</h1>
        <p>
          Une los campos de cada API con los de PickLog. Se configura una vez, sin programar, y
          avisa si la API cambia. APIs simuladas con campos de ejemplo.
        </p>
      </div>
    </header>

    <p v-if="error" class="aviso aviso--error" role="alert">
      <CircleAlert aria-hidden="true" /><span>{{ error }}</span>
    </p>

    <div class="filtros">
      <label class="control">
        Perfil de mapeo
        <select
          :value="perfilId"
          @change="elegirPerfil(($event.target as HTMLSelectElement).value)"
        >
          <optgroup label="Entrada: de la API de planilla a PickLog">
            <option v-for="p in entradas" :key="p.id" :value="p.id">
              {{ p.nombre.replace('Planilla → ', '') }}
            </option>
          </optgroup>
          <optgroup label="Salida: de PickLog al ERP">
            <option v-for="p in salidas" :key="p.id" :value="p.id">
              {{ p.nombre.replace(' → ERP', '') }}
            </option>
          </optgroup>
        </select>
      </label>
      <PlBoton variante="secundario" :cargando="cargando" @click="cargarApi">
        <template #icono><RefreshCw aria-hidden="true" /></template>
        Volver a leer la API
      </PlBoton>
      <p v-if="resumen" class="estado-perfil">
        <template v-if="resumen.calibrado">
          Versión {{ resumen.version }} · guardado {{ fechaHora(resumen.actualizado) }}
        </template>
        <template v-else>Aún no calibrado con la API</template>
      </p>
    </div>

    <div
      v-if="perfilPendiente"
      class="aviso aviso--alerta confirmar"
      role="group"
      aria-label="Cambios sin guardar"
    >
      <TriangleAlert aria-hidden="true" />
      <span>Hay cambios sin guardar en este perfil. Si cambias de perfil, se pierden.</span>
      <span class="confirmar-botones">
        <PlBoton variante="secundario" @click="descartarYCambiar">Descartar y cambiar</PlBoton>
        <PlBoton variante="texto" @click="perfilPendiente = null">Seguir editando</PlBoton>
      </span>
    </div>

    <template v-if="exploracion && perfil">
      <div v-if="apiCambio" class="aviso aviso--alerta" role="status">
        <TriangleAlert aria-hidden="true" />
        <span>
          <strong>La API cambió desde que se guardó este perfil.</strong>
          <template v-if="cambios.agregados.size">
            Campos nuevos: <span class="mono">{{ [...cambios.agregados].join(', ') }}</span
            >.
          </template>
          <template v-if="cambios.eliminados.size">
            Ya no vienen: <span class="mono">{{ [...cambios.eliminados].join(', ') }}</span
            >.
          </template>
          <template v-if="cambios.cambiados.size">
            Cambiaron de tipo:
            <template v-for="(c, i) in cambios.cambiados.values()" :key="c.ruta">
              <span class="mono">{{ c.ruta }}</span> ({{ tipoLegible(c.antes) }} →
              {{ tipoLegible(c.despues) }}){{
                i < cambios.cambiados.size - 1 ? ', ' : ''
              }} </template
            >.
          </template>
          La sincronización queda detenida hasta revisar y guardar el perfil.
        </span>
      </div>
      <p v-else-if="sinCalibrar" class="aviso aviso--info">
        <Info aria-hidden="true" />
        <span>
          Primera lectura de esta API: revisa las relaciones y guarda el perfil para registrar su
          esquema.
        </span>
      </p>

      <section class="bloque mapeo" aria-labelledby="mapeo-titulo">
        <div class="bloque-cabecera">
          <h2 id="mapeo-titulo">{{ sistemaOrigen }} → {{ sistemaDestino }}</h2>
          <div class="vistas" role="group" aria-label="Forma de ver el mapeo">
            <button type="button" :aria-pressed="vista === 'lienzo'" @click="vista = 'lienzo'">
              Lienzo
            </button>
            <button type="button" :aria-pressed="vista === 'lista'" @click="vista = 'lista'">
              Lista
            </button>
          </div>
        </div>

        <dl class="semaforo">
          <div>
            <dt>Compatibles</dt>
            <dd>{{ cuenta.ok }}</dd>
          </div>
          <div>
            <dt>Requieren conversión</dt>
            <dd>{{ cuenta.convertir }}</dd>
          </div>
          <div>
            <dt>No calzan</dt>
            <dd>{{ cuenta.error + cuenta.falta }}</dd>
          </div>
          <div>
            <dt>Sin relación</dt>
            <dd>{{ cuenta.libre }}</dd>
          </div>
        </dl>

        <div v-if="pendientes.length" class="sugerencias">
          <Lightbulb aria-hidden="true" />
          <span>
            {{ pendientes.length }}
            {{ pendientes.length === 1 ? 'sugerencia' : 'sugerencias' }} por nombre y tipo{{
              vista === 'lienzo' ? ' (líneas punteadas)' : ''
            }}.
          </span>
          <PlBoton variante="secundario" @click="usarTodas">Usar las sugerencias</PlBoton>
        </div>

        <div class="area" :class="{ 'area--con-editor': filaElegida }">
          <div v-show="vista === 'lienzo'" class="lienzo-marco">
            <VueFlow
              :id="ID_LIENZO"
              v-model:nodes="nodos"
              :edges="aristas"
              class="lienzo"
              :style="{ height: `${altoLienzo}px` }"
              :connection-mode="ConnectionMode.Strict"
              :delete-key-code="null"
              :zoom-on-scroll="false"
              :prevent-scrolling="false"
              :min-zoom="0.35"
              :max-zoom="1.5"
              :edges-updatable="false"
              :elements-selectable="false"
              aria-label="Lienzo del mapeo: arrastra desde el punto de un campo de origen hasta uno de destino"
              @connect="alConectar"
              @edge-click="alTocarArista"
            >
              <template #node-esquema="props">
                <NodoEsquema :data="props.data" />
              </template>
            </VueFlow>
            <div class="lienzo-ayuda">
              <p>
                Arrastra desde el punto de un campo de la izquierda hasta uno de la derecha. Toca
                una línea o un campo para editar la relación.
              </p>
              <div class="lienzo-herramientas">
                <button type="button" aria-label="Acercar" @click="zoomIn()">
                  <ZoomIn aria-hidden="true" />
                </button>
                <button type="button" aria-label="Alejar" @click="zoomOut()">
                  <ZoomOut aria-hidden="true" />
                </button>
                <button type="button" aria-label="Ajustar a la vista" @click="ajustar">
                  <Maximize aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>

          <div v-show="vista === 'lista'" class="tabla-contenedor">
            <table class="tabla tabla--apilable">
              <thead>
                <tr>
                  <th scope="col">Campo de {{ sistemaDestino }}</th>
                  <th scope="col">Viene de</th>
                  <th scope="col">Conversión</th>
                  <th scope="col">Estado</th>
                </tr>
              </thead>
              <tbody>
                <tr
                  v-for="f in filas"
                  :key="f.campo.ruta"
                  :class="{ elegida: seleccion === f.campo.ruta }"
                >
                  <td class="cabeza">
                    <button
                      type="button"
                      class="enlace-fila mono"
                      aria-controls="editor-relacion"
                      :aria-expanded="seleccion === f.campo.ruta"
                      @click="abrirEditor(f.campo.ruta)"
                    >
                      {{ f.campo.ruta }}
                    </button>
                    <span class="secundario">
                      {{ tipoLegible(f.campo) }}{{ f.campo.obligatorio ? ' · obligatorio' : '' }}
                    </span>
                  </td>
                  <td data-etiqueta="Viene de" class="ancho">
                    <span v-if="f.relacion?.origen" class="mono">{{ f.relacion.origen }}</span>
                    <span v-else-if="f.relacion?.constante !== undefined">
                      Valor fijo <span class="mono">{{ valorCelda(f.relacion.constante) }}</span>
                    </span>
                    <span v-else class="secundario">—</span>
                  </td>
                  <td data-etiqueta="Conversión">
                    {{ f.relacion ? resumenRelacion(f.relacion) || 'Tal cual' : '—' }}
                  </td>
                  <td data-etiqueta="Estado">
                    <PlEstado
                      :tipo="PRESENTACION_ESTADO[f.estado].tipo"
                      :texto="PRESENTACION_ESTADO[f.estado].texto"
                      :icono="PRESENTACION_ESTADO[f.estado].icono"
                    />
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          <aside
            v-if="filaElegida"
            id="editor-relacion"
            class="panel-editor"
            aria-label="Relación elegida"
          >
            <EditorRelacion
              :key="filaElegida.campo.ruta"
              :fila="filaElegida"
              :campos-origen="exploracion.esquemaOrigen.campos"
              :muestra="exploracion.muestra"
              :sistema-origen="sistemaOrigen"
              @cambiar="cambiarRelacion"
              @sugerencia="usarSugerencia(filaElegida.campo.ruta)"
            />
          </aside>
        </div>
      </section>

      <div v-if="validacion && !validacion.valido" class="aviso aviso--error" role="status">
        <CircleAlert aria-hidden="true" />
        <span>
          <strong>Para guardar, corrige:</strong>{{ ' ' }}
          <template v-for="(e, i) in validacion.errores" :key="`${e.campo}-${i}`">
            <button
              type="button"
              class="enlace-error mono"
              aria-controls="editor-relacion"
              @click="abrirEditor(e.campo)"
            >
              {{ e.campo }}
            </button>
            ({{ minuscula(e.mensaje)
            }}<template v-if="filasPorRuta.get(e.campo)?.sugerencia"
              >; usa la sugerencia
              <span class="mono">{{
                filasPorRuta.get(e.campo)?.sugerencia?.origen
              }}</span></template
            >){{ i < validacion.errores.length - 1 ? ' · ' : '.' }}
          </template>
        </span>
      </div>

      <div class="barra-guardar">
        <p class="estado-cambios">
          <template v-if="sucio">Cambios sin guardar.</template>
          <template v-else-if="apiCambio || sinCalibrar"
            >Guarda para registrar el esquema actual de la API.</template
          >
          <template v-else>Todo guardado.</template>
        </p>
        <PlBoton variante="texto" :desactivado="!sucio" @click="descartar">
          <template #icono><Undo2 aria-hidden="true" /></template>
          Descartar cambios
        </PlBoton>
        <PlBoton :cargando="guardando" :desactivado="!puedeGuardar" @click="guardar">
          <template #icono><Save aria-hidden="true" /></template>
          Guardar perfil
        </PlBoton>
      </div>

      <div v-if="aviso" class="aviso" :class="`aviso--${aviso.tipo}`" role="status">
        <component :is="ICONO_AVISO[aviso.tipo]" aria-hidden="true" />
        <span>{{ aviso.texto }}</span>
        <PlBoton
          v-if="puedeSincronizar && aviso.tipo === 'ok'"
          variante="secundario"
          :cargando="sincronizando"
          @click="sincronizar"
        >
          <template #icono><RefreshCw aria-hidden="true" /></template>
          Sincronizar ahora
        </PlBoton>
      </div>

      <section class="bloque" aria-labelledby="previa-titulo">
        <div class="bloque-cabecera">
          <h2 id="previa-titulo">Vista previa</h2>
          <PlBoton variante="secundario" :cargando="probando" @click="probar">
            <template #icono><Play aria-hidden="true" /></template>
            {{ esSalida ? 'Probar con el último reporte' : 'Probar con la muestra' }}
          </PlBoton>
        </div>
        <p v-if="!previa" class="vacio-tabla">
          Aplica las relaciones de esta pantalla, aún sin guardar, a
          {{
            esSalida
              ? 'el último reporte creado'
              : `${exploracion.muestra.length} registros de la API`
          }}.
        </p>
        <p v-else-if="!previa.resultados.length" class="vacio-tabla">
          Aún no hay reportes. Crea uno desde Pre-planilla para ver cómo saldría hacia el ERP.
        </p>
        <template v-else-if="!esSalida">
          <p class="pista-desliza">Desliza la tabla a la derecha para ver todas las columnas.</p>
          <div class="tabla-contenedor previa-entrada">
            <table class="tabla tabla--apilable">
              <thead>
                <tr>
                  <th scope="col">Registro</th>
                  <th scope="col">Resultado</th>
                  <th v-for="c in columnasPrevia" :key="c" scope="col" class="mono">{{ c }}</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="(r, i) in previa.resultados" :key="i">
                  <td class="cabeza">Registro {{ i + 1 }}</td>
                  <td data-etiqueta="Resultado">
                    <PlEstado v-if="!r.errores.length" tipo="ok" texto="Válido" />
                    <template v-else>
                      <PlEstado
                        tipo="rechazo"
                        :texto="r.errores.length === 1 ? '1 error' : `${r.errores.length} errores`"
                      />
                      <span v-for="e in r.errores" :key="e.campo" class="secundario">
                        <span class="mono">{{ e.campo }}</span
                        >: {{ e.mensaje }}
                      </span>
                    </template>
                  </td>
                  <td v-for="c in columnasPrevia" :key="c" :data-etiqueta="c">
                    {{ valorCelda(r.valor[c]) }}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </template>
        <div v-else class="previa-salida">
          <template v-for="(r, i) in previa.resultados" :key="i">
            <p v-if="!r.errores.length" class="aviso aviso--ok">
              <CircleCheck aria-hidden="true" />
              <span>El paquete cumple el contrato del ERP.</span>
            </p>
            <p v-else class="aviso aviso--error">
              <CircleAlert aria-hidden="true" />
              <span>
                {{ r.errores.length === 1 ? '1 error' : `${r.errores.length} errores` }}:
                <template v-for="e in r.errores.slice(0, 5)" :key="e.campo">
                  <span class="mono">{{ e.campo }}</span> {{ e.mensaje }}.
                </template>
              </span>
            </p>
            <pre class="json mono">{{ recortar(r.valor) }}</pre>
          </template>
        </div>
      </section>

      <section v-if="!esSalida" class="bloque demo" aria-labelledby="demo-titulo">
        <div class="bloque-cabecera">
          <h2 id="demo-titulo">Demostración: el proveedor cambia su API</h2>
        </div>
        <div class="demo-cuerpo">
          <p>
            La API de planilla simulada publica hoy la
            <strong>versión {{ versionApi }}</strong
            >. La versión 2 renombra <span class="mono">FechaIngreso</span> a
            <span class="mono">FechaAlta</span> y entrega
            <span class="mono">NroDocumento</span> como número. Ábrela en el perfil Trabajadores
            para ver cómo el mapeador detecta el cambio y se corrige sin tocar código.
          </p>
          <PlBoton variante="secundario" :cargando="cambiandoVersion" @click="alternarVersion">
            {{ versionApi === 1 ? 'Publicar la versión 2' : 'Volver a la versión 1' }}
          </PlBoton>
        </div>
      </section>
    </template>
    <p v-else-if="cargando" class="cargando">Leyendo la API…</p>
  </div>
</template>

<style scoped>
.estado-perfil {
  display: flex;
  align-items: center;
  min-height: var(--toque-min);
  margin: 0;
  color: var(--texto-2);
  font-size: var(--t-xs);
  font-weight: 700;
}

.confirmar {
  flex-wrap: wrap;
}

.confirmar > span:first-of-type {
  flex: 1 1 16rem;
}

.confirmar-botones {
  display: flex;
  flex-wrap: wrap;
  gap: var(--e-2);
}

.vistas {
  display: inline-flex;
  padding: 3px;
  border-radius: var(--radio-pildora);
  background: var(--fondo-hundido);
}

.vistas button {
  min-height: var(--toque-min);
  padding: 0 var(--e-4);
  border: 0;
  border-radius: var(--radio-pildora);
  background: transparent;
  color: var(--texto);
  font: inherit;
  font-size: var(--t-s);
  font-weight: 700;
  cursor: pointer;
}

.vistas button[aria-pressed='true'] {
  background: var(--superficie);
  box-shadow: 0 0 0 1px var(--borde-campo);
}

.vistas button:focus-visible {
  outline: 2px solid var(--accion);
  outline-offset: 2px;
}

.semaforo {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  margin: 0;
  border-top: 1px solid var(--borde);
  border-bottom: 1px solid var(--borde);
}

.semaforo div {
  padding: var(--e-3) var(--e-4);
}

.semaforo div + div {
  border-left: 1px solid var(--borde);
}

.semaforo dt {
  color: var(--texto-2);
  font-size: var(--t-xs);
  font-weight: 800;
}

.semaforo dd {
  margin: 0;
  font-size: var(--t-l);
  font-weight: 800;
  font-variant-numeric: tabular-nums;
}

.sugerencias {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--e-3);
  padding: var(--e-3) var(--e-4);
  border-bottom: 1px solid var(--borde);
  font-size: var(--t-s);
  font-weight: 700;
}

.sugerencias > svg {
  width: 20px;
  height: 20px;
  color: var(--texto-2);
}

.sugerencias > span {
  flex: 1 1 14rem;
}

.area {
  display: grid;
}

@media (min-width: 1100px) {
  .area--con-editor {
    grid-template-columns: minmax(0, 1fr) 22rem;
  }

  .panel-editor {
    border-left: 1px solid var(--borde);
  }
}

@media (max-width: 1099px) {
  .panel-editor {
    border-top: 1px solid var(--borde);
  }
}

.panel-editor {
  padding: var(--e-5) var(--e-4);
}

.lienzo-marco {
  position: relative;
  background: var(--fondo);
}

.lienzo-ayuda p {
  flex: 1 1 20rem;
  margin: 0;
}

.lienzo-herramientas {
  display: flex;
  flex: none;
  gap: 2px;
  padding: 3px;
  border: 1px solid var(--borde);
  border-radius: var(--radio-pildora);
  background: var(--superficie);
}

.lienzo-herramientas button {
  display: grid;
  place-items: center;
  width: 40px;
  height: 40px;
  border: 0;
  border-radius: var(--radio-pildora);
  background: transparent;
  color: var(--texto);
  cursor: pointer;
}

.lienzo-herramientas button:hover {
  background: var(--fondo);
}

.lienzo-herramientas button:focus-visible {
  outline: 2px solid var(--accion);
  outline-offset: 1px;
}

.lienzo-herramientas svg {
  width: 18px;
  height: 18px;
}

.lienzo-ayuda {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--e-3);
  margin: 0;
  padding: var(--e-3) var(--e-4);
  border-top: 1px solid var(--borde);
  background: var(--superficie);
  color: var(--texto-2);
  font-size: var(--t-xs);
  font-weight: 600;
}

.lienzo :deep(.vue-flow__edge-path) {
  transition: stroke-width var(--paso) var(--salida);
}

.lienzo :deep(.vue-flow__edge) {
  cursor: pointer;
}

.lienzo :deep(.vue-flow__connectionline path) {
  stroke: var(--accion);
  stroke-width: 2;
}

.lienzo :deep(.vue-flow__node) {
  border-radius: var(--radio-m);
}

.lienzo :deep(.vue-flow__handle.connecting),
.lienzo :deep(.vue-flow__handle:hover) {
  background: var(--accion);
}

.enlace-fila,
.enlace-error {
  padding: 0;
  border: 0;
  background: none;
  color: var(--accion);
  font: inherit;
  font-weight: 700;
  text-align: left;
  text-decoration: underline;
  text-underline-offset: 3px;
  cursor: pointer;
}

.enlace-fila {
  font-size: var(--t-xs);
  overflow-wrap: break-word;
}

@media (max-width: 640px) {
  .tabla--apilable td.ancho {
    grid-column: 1 / -1;
  }
}

tr.elegida,
tr.elegida td {
  background: var(--accion-suave);
}

.barra-guardar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: var(--e-3);
}

.estado-cambios {
  flex: 1 1 12rem;
  margin: 0;
  color: var(--texto-2);
  font-size: var(--t-s);
  font-weight: 700;
}

.previa-salida {
  display: grid;
  gap: var(--e-3);
  padding: var(--e-4);
}

.json {
  max-height: 28rem;
  margin: 0;
  overflow: auto;
  padding: var(--e-4);
  border: 1px solid var(--borde);
  border-radius: var(--radio-s);
  background: var(--fondo);
  font-size: var(--t-xs);
  line-height: 1.5;
}

.demo-cuerpo {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--e-4);
  padding: 0 var(--e-4) var(--e-4);
}

.demo-cuerpo p {
  flex: 1 1 28rem;
  max-width: 70ch;
  margin: 0;
  font-size: var(--t-s);
}

@media (max-width: 760px) {
  .semaforo {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .semaforo div:nth-child(3) {
    border-left: 0;
  }

  .semaforo div:nth-child(n + 3) {
    border-top: 1px solid var(--borde);
  }
}

/* `font: inherit` de los enlaces-botón no debe quitar la mono a los nombres de campo */
.enlace-fila.mono,
.enlace-error.mono {
  font-family: var(--fuente-mono);
}

/* Vista previa: una línea por valor (los nombres no se parten en tres) y la tabla se desliza */
.previa-entrada td,
.previa-entrada th {
  white-space: nowrap;
}

.pista-desliza {
  margin: 0;
  padding: 0 var(--e-4) var(--e-2);
  color: var(--texto-2);
  font-size: var(--t-xs);
  font-weight: 600;
}

@media (max-width: 640px) {
  .pista-desliza {
    display: none;
  }

  .previa-entrada td,
  .previa-entrada th {
    white-space: normal;
  }
}
</style>
