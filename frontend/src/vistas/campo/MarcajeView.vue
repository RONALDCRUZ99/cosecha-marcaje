<script setup lang="ts">
/**
 * Marcaje: todo en una sola ventana. Primero el fotocheck del trabajador, luego sus jabas;
 * otro fotocheck cambia de trabajador. Las lecturas llegan de cualquier fuente de
 * `lectorCodigos` (escáner del equipo, cámara, intent del APK, a mano o el simulador de la
 * demostración) y se guardan primero en el equipo.
 */
import { computed, nextTick, onMounted, ref } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import {
  Camera,
  Check,
  CircleSlash,
  Cloud,
  CloudOff,
  Copy,
  IdCard,
  Keyboard,
  MapPin,
  RefreshCw,
  ScanLine,
  Undo2,
} from 'lucide-vue-next'
import type { MotivoRechazo } from '@compartido/marcaje'
import type { Trabajador } from '@compartido/tipos'
import PlBoton from '@/componentes/PlBoton.vue'
import PlEstado, { type TipoEstado } from '@/componentes/PlEstado.vue'
import { jabasDe } from '@/campo/jornada'
import { avisar } from '@/lector/aviso'
import { camaraDisponible } from '@/lector/camara'
import { leerConfigLector, useLectorCodigos, type FuenteLectura } from '@/lector/lectorCodigos'
import { useJornada, type LecturaReciente } from '@/stores/jornada'
import { baseSkuDemo, guionDeLecturas, iniciales, nombreLegible } from './demo'
import LectorCamara from './LectorCamara.vue'

interface Vista {
  id: number
  hora: string
  estado: TipoEstado
  esTrabajador: boolean
  /** Lo que pasó, en una palabra que se lee de lejos. */
  palabra: string
  titulo: string
  detalle: string
}

const ICONOS = { ok: Check, repetida: Copy, rechazo: CircleSlash, cola: Undo2 } as const

const MOTIVOS: Record<MotivoRechazo, string> = {
  'sin-contexto': 'Elija dónde trabaja antes de escanear',
  'formato-desconocido': 'No es un fotocheck ni una etiqueta de jaba',
  'trabajador-no-encontrado': 'Ese fotocheck no está en la planilla',
  'trabajador-no-activo': 'Trabajador cesado o de vacaciones: no se puede marcar',
  'sin-trabajador': 'Primero escanee el fotocheck del trabajador',
  'grupo-vencido': 'Pasó mucho tiempo: vuelva a escanear el fotocheck',
  'sku-de-otro-trabajador': 'Esta jaba ya es de otro trabajador',
}

const j = useJornada()
// Puede no haber router (pruebas de componente): por eso el acceso opcional.
const ruta = useRoute() as ReturnType<typeof useRoute> | undefined
const configLector = ref(leerConfigLector())
const camara = ref(false)
const anuncio = ref('')
const pasoGuion = ref(0)

const manual = ref(false)
const codigo = ref('')
const errorCodigo = ref('')
const campoCodigo = ref<HTMLInputElement | null>(null)

const ctx = computed(() => j.contexto)
const meta = computed(() => j.config?.metaJabasDia ?? 0)
const actual = computed<Trabajador | undefined>(() => {
  const id = j.jornada.marcaje.grupo?.trabajadorId
  return id ? j.porId.get(id) : undefined
})
const jabas = computed(() => (actual.value ? jabasDe(j.jornada, actual.value.id) : 0))
const avance = computed(() => (meta.value ? Math.min(jabas.value / meta.value, 1) : 0))
const metaTexto = computed(() => {
  const faltan = meta.value - jabas.value
  return faltan > 0
    ? `Faltan ${faltan} para la meta de ${meta.value}`
    : `Meta de ${meta.value} alcanzada`
})
const listo = computed(() => !!j.config && j.trabajadores.length > 0)
const guion = computed(() =>
  guionDeLecturas(j.trabajadores, baseSkuDemo(j.dispositivo, j.jornada.fecha)),
)
const vistas = computed(() => j.lecturas.map(describir))
const ultima = computed(() => vistas.value[0])
/**
 * La jaba que «Deshacer» quitaría: la última sumada, y solo si es del trabajador en curso
 * (así nunca baja la cuenta de alguien que no está en pantalla). El botón la nombra.
 */
const deshacible = computed(() => {
  const id = j.recientes.at(-1)
  const jaba = id ? j.jornada.jabas.find((x) => x.id === id) : undefined
  return jaba && !jaba.anulada && jaba.trabajadorId === actual.value?.id ? jaba : undefined
})
const conCamara = computed(() => configLector.value.camara && camaraDisponible())

useLectorCodigos(
  (texto, fuente) => leer(texto, fuente),
  () => configLector.value,
)

onMounted(async () => {
  j.revisarDia()
  await j.refrescar()
  // Solo en desarrollo: ?lugar=demo elige el primer fundo, lote y labor (capturas y pruebas).
  if (import.meta.env.DEV && ruta?.query.lugar === 'demo' && !ctx.value) elegirLugarDemo()
  // Solo en desarrollo: ?pasos=N avanza N lecturas del guion (capturas y pruebas manuales).
  const pasos = Number(ruta?.query.pasos)
  if (import.meta.env.DEV && Number.isInteger(pasos) && ctx.value) {
    for (let i = 0; i < Math.min(pasos, 50); i++) simular()
  }
})

function elegirLugarDemo() {
  const cat = j.catalogos
  const lote = cat?.lotes[0]
  const fundo = cat?.fundos.find((f) => f.id === lote?.fundoId)
  const cc = cat?.centrosCosto.find((c) => c.id === lote?.centroCostoIds[0])
  const act = cat?.actividades.find((a) => a.habilitada)
  const labor = cat?.labores.find((l) => l.actividadId === act?.id)
  if (!lote || !fundo || !cc || !act || !labor) return
  j.fijarContexto({
    fundoId: fundo.id,
    loteId: lote.id,
    centroCostoId: cc.id,
    actividadId: act.id,
    laborId: labor.id,
    nombres: {
      fundo: fundo.nombre,
      lote: lote.nombre,
      centroCosto: cc.codigo,
      actividad: act.nombre,
      labor: labor.nombre,
    },
  })
}

function hora(fechaHora: string) {
  // «08:42 a. m.» con espacio duro para que no se parta en dos líneas.
  const [h = 0, m = 0] = fechaHora.slice(11, 16).split(':').map(Number)
  const sufijo = h < 12 ? 'a. m.' : 'p. m.'
  return `${String(h % 12 || 12).padStart(2, '0')}:${String(m).padStart(2, '0')} ${sufijo}`
}

function describir({ id, fechaHora, resultado: r }: LecturaReciente): Vista {
  const base = { id, hora: hora(fechaHora) }
  switch (r.tipo) {
    case 'trabajador':
      return {
        ...base,
        estado: 'ok',
        esTrabajador: true,
        palabra: 'Trabajador listo',
        titulo: nombreLegible(r.trabajador.nombre),
        detalle: 'Trabajador listo: ahora escanee sus jabas',
      }
    case 'jaba':
      return {
        ...base,
        estado: 'ok',
        esTrabajador: false,
        palabra: 'Sumó',
        titulo: r.jaba.sku,
        detalle: 'Una jaba más para el trabajador',
      }
    case 'repetida':
      return {
        ...base,
        estado: 'repetida',
        esTrabajador: false,
        palabra: 'Repetida',
        titulo: r.sku,
        detalle: 'Ya estaba registrada (otro lado de la jaba): no suma',
      }
    case 'rechazada':
      return {
        ...base,
        estado: 'rechazo',
        esTrabajador: false,
        palabra: 'Rechazada',
        titulo: r.texto,
        detalle: MOTIVOS[r.motivo],
      }
    case 'deshecha':
      return {
        ...base,
        estado: 'cola',
        esTrabajador: false,
        palabra: 'Deshecha',
        titulo: r.sku,
        detalle: 'Se quitó la última jaba: ya no cuenta',
      }
  }
}

function leer(texto: string, fuente: FuenteLectura) {
  const resultado = j.leerCodigo(texto.trim().toUpperCase(), fuente)
  if (!resultado) return
  avisar(resultado.tipo === 'rechazada' ? 'rechazo' : resultado.tipo, configLector.value)
  const v = ultima.value
  anuncio.value =
    resultado.tipo === 'jaba'
      ? `Jaba registrada. ${jabas.value} jabas.`
      : v
        ? `${v.titulo}. ${v.detalle}.`
        : ''
}

/** Demostración: entrega la siguiente lectura del guion, como lo haría el escáner. */
function simular() {
  const lista = guion.value
  if (lista.length === 0) return
  leer(lista[pasoGuion.value % lista.length]!, 'simulador')
  pasoGuion.value++
}

function deshacer() {
  const sku = j.deshacer()
  if (sku) {
    avisar('repetida', configLector.value)
    anuncio.value = `Se quitó la jaba ${sku}.`
  }
}

async function abrirManual() {
  manual.value = true
  errorCodigo.value = ''
  await nextTick()
  campoCodigo.value?.focus()
}

function enviarCodigo() {
  const texto = codigo.value.trim()
  if (!texto) {
    errorCodigo.value = 'Escriba el DNI del trabajador o el código de la jaba.'
    return
  }
  leer(texto, 'manual')
  codigo.value = ''
  errorCodigo.value = ''
  manual.value = false
}

function tipoPagoLegible(t: Trabajador) {
  return t.tipoPago.charAt(0).toUpperCase() + t.tipoPago.slice(1)
}
</script>

<template>
  <div class="marcaje">
    <header v-if="ctx" class="lugar">
      <div>
        <h1>{{ ctx.nombres.fundo }} · {{ ctx.nombres.lote }}</h1>
        <p class="detalle-lugar">
          <span class="mono">{{ ctx.nombres.centroCosto }}</span> · {{ ctx.nombres.labor }}
        </p>
      </div>
      <RouterLink :to="{ name: 'inicio' }" class="cambiar">Cambiar</RouterLink>
    </header>

    <p class="conexion" role="status">
      <component
        :is="j.sincronizando ? RefreshCw : j.enLinea ? Cloud : CloudOff"
        aria-hidden="true"
        :stroke-width="2.25"
      />
      <span v-if="j.sincronizando">Enviando al servidor…</span>
      <span v-else-if="j.enLinea">
        Con señal · <strong>{{ j.pendientes }}</strong>
        {{ j.pendientes === 1 ? 'registro' : 'registros' }} por enviar
      </span>
      <span v-else>
        Sin señal · <strong>{{ j.pendientes }}</strong>
        {{ j.pendientes === 1 ? 'registro guardado' : 'registros guardados' }} en el equipo
      </span>
    </p>

    <p v-if="j.errorDatos" class="tarjeta aviso-error" role="alert">{{ j.errorDatos }}</p>

    <section v-if="!ctx" class="tarjeta espera" aria-labelledby="sin-lugar-titulo">
      <span class="espera-icono" aria-hidden="true"><MapPin :stroke-width="2" /></span>
      <h2 id="sin-lugar-titulo">Elija dónde trabaja hoy</h2>
      <p class="sub">Fundo, lote, centro de costo y labor: quedan fijos para cada lectura.</p>
      <RouterLink :to="{ name: 'inicio' }" class="boton-enlace">Elegir lugar de trabajo</RouterLink>
    </section>

    <template v-else>
      <LectorCamara v-if="camara" @leer="(t) => leer(t, 'camara')" @cerrar="camara = false" />

      <section v-if="actual" class="tarjeta trabajador" aria-labelledby="trabajador-nombre">
        <div class="quien">
          <span class="iniciales" aria-hidden="true">{{ iniciales(actual.nombre) }}</span>
          <div>
            <h2 id="trabajador-nombre">{{ nombreLegible(actual.nombre) }}</h2>
            <p class="sub">
              <span class="mono">DNI {{ actual.identificador }}</span> ·
              {{ tipoPagoLegible(actual) }}
            </p>
          </div>
        </div>
        <p class="conteo">
          <strong>{{ jabas }}</strong>
          <span>{{ jabas === 1 ? 'jaba' : 'jabas' }} hoy</span>
        </p>
        <template v-if="meta">
          <div
            class="avance"
            role="progressbar"
            :aria-valuenow="jabas"
            aria-valuemin="0"
            :aria-valuemax="meta"
            :aria-label="metaTexto"
          >
            <span :style="{ transform: `scaleX(${avance})` }" />
          </div>
          <p class="sub meta">{{ metaTexto }}</p>
        </template>
        <p class="siguiente">
          Escanee sus jabas. Para cambiar de trabajador, escanee otro fotocheck.
        </p>
      </section>

      <section v-else-if="!camara" class="tarjeta espera" aria-labelledby="espera-titulo">
        <span class="espera-icono" aria-hidden="true"><IdCard :stroke-width="2" /></span>
        <h2 id="espera-titulo">Escanee el fotocheck del trabajador</h2>
        <p class="sub">Después, cada jaba que entregue se suma a su cuenta.</p>
      </section>

      <section
        v-if="ultima"
        :key="ultima.id"
        class="lectura"
        :class="`lectura--${ultima.estado}`"
        aria-label="Última lectura"
      >
        <component
          :is="ICONOS[ultima.estado]"
          class="lectura-icono"
          aria-hidden="true"
          :stroke-width="2.5"
        />
        <div>
          <p class="lectura-palabra">{{ ultima.palabra }}</p>
          <p class="lectura-titulo" :class="{ mono: !ultima.esTrabajador }">{{ ultima.titulo }}</p>
          <p class="lectura-detalle">{{ ultima.detalle }} · {{ ultima.hora }}</p>
        </div>
      </section>

      <div v-if="!camara && (conCamara || !listo)" class="escanear-fijo">
        <PlBoton
          tamano="campo"
          ancho
          :cargando="j.cargando && !listo"
          :desactivado="!listo || !conCamara"
          @click="camara = true"
        >
          <template v-if="listo" #icono><Camera aria-hidden="true" /></template>
          {{ listo ? 'Escanear con la cámara' : 'Cargando planilla…' }}
        </PlBoton>
      </div>

      <div class="acciones">
        <p class="lector-listo">
          <ScanLine aria-hidden="true" />
          <span>
            {{
              conCamara
                ? 'También lee el escáner del equipo (PDA, USB o Bluetooth) sin tocar nada.'
                : 'Use el escáner del equipo (PDA, USB o Bluetooth): lee sin tocar nada.'
            }}
          </span>
        </p>

        <form v-if="manual" class="manual" novalidate @submit.prevent="enviarCodigo">
          <label for="codigo-manual">DNI del trabajador o código de la jaba</label>
          <div class="manual-fila">
            <input
              id="codigo-manual"
              ref="campoCodigo"
              v-model="codigo"
              class="mono"
              autocapitalize="characters"
              autocomplete="off"
              placeholder="43084961 o J-004820"
              :aria-invalid="errorCodigo ? true : undefined"
              aria-describedby="codigo-error"
            />
            <PlBoton tipo="submit">Registrar</PlBoton>
          </div>
          <p id="codigo-error" class="error" role="alert">{{ errorCodigo }}</p>
          <PlBoton variante="texto" @click="manual = false">Cancelar</PlBoton>
        </form>
        <PlBoton v-else variante="secundario" tamano="campo" ancho @click="abrirManual">
          <template #icono><Keyboard aria-hidden="true" /></template>
          Ingresar código a mano
        </PlBoton>

        <PlBoton v-if="deshacible" variante="texto" @click="deshacer">
          <template #icono><Undo2 aria-hidden="true" /></template>
          Deshacer <span class="mono">{{ deshacible.sku }}</span>
        </PlBoton>

        <div class="demo">
          <p>
            Demostración: sin escáner ni etiquetas, el simulador entrega lecturas de la planilla
            sintética.
          </p>
          <PlBoton variante="secundario" :desactivado="!listo" @click="simular">
            <template #icono><ScanLine aria-hidden="true" /></template>
            Simular una lectura
          </PlBoton>
        </div>
      </div>

      <section v-if="vistas.length > 1" class="recientes" aria-labelledby="recientes-titulo">
        <h2 id="recientes-titulo">Lecturas recientes</h2>
        <ol>
          <li v-for="l in vistas" :key="l.id">
            <span class="reciente-texto">
              <span :class="{ mono: !l.esTrabajador }">{{ l.titulo }}</span>
              <span class="sub">{{ l.detalle }}</span>
            </span>
            <span class="hora">{{ l.hora }}</span>
            <PlEstado
              :tipo="l.estado"
              :texto="l.esTrabajador ? 'Trabajador' : l.palabra"
              :icono="ICONOS[l.estado]"
            />
          </li>
        </ol>
      </section>
    </template>

    <p class="solo-lector" aria-live="polite">{{ anuncio }}</p>
  </div>
</template>

<style scoped>
.marcaje {
  display: grid;
  gap: var(--e-3);
}
.lugar {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: var(--e-3);
  padding-top: var(--e-2);
}
.cambiar {
  display: inline-flex;
  align-items: center;
  min-height: var(--toque-min);
  padding: 0 var(--e-4);
  border: 1px solid var(--borde-campo);
  border-radius: var(--radio-pildora);
  background: var(--superficie);
  color: var(--texto);
  font-weight: 800;
  text-decoration: none;
}
.boton-enlace {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  min-height: var(--toque);
  margin-top: var(--e-3);
  border-radius: var(--radio-pildora);
  background: var(--accion);
  color: var(--texto-inverso);
  font-size: var(--t-m);
  font-weight: 800;
  text-decoration: none;
}
.cambiar:focus-visible,
.boton-enlace:focus-visible {
  outline: 3px solid var(--accion);
  outline-offset: 3px;
}
.lector-listo {
  display: flex;
  align-items: flex-start;
  gap: var(--e-2);
  color: var(--texto-2);
  font-size: var(--t-s);
  font-weight: 700;
}
.lector-listo svg {
  width: 20px;
  height: 20px;
  flex: none;
  margin-top: 1px;
}
.acciones > :deep(.boton--texto) {
  justify-self: center;
}
.lugar h1 {
  font-size: var(--t-l);
  font-weight: 800;
}
.detalle-lugar {
  margin-top: 2px;
  font-size: var(--t-xs);
  color: var(--texto-2);
}
.conexion {
  display: flex;
  align-items: center;
  gap: var(--e-2);
  padding: var(--e-2) var(--e-4);
  background: var(--cola-fondo);
  color: var(--cola);
  border-radius: var(--radio-pildora);
  font-size: var(--t-s);
  font-weight: 700;
}
.conexion svg {
  width: 20px;
  height: 20px;
  flex: none;
}
.tarjeta {
  background: var(--superficie);
  border: 1px solid var(--borde);
  border-radius: var(--radio-l);
  padding: var(--e-5);
}
.aviso-error {
  border-color: var(--rechazo);
  background: var(--rechazo-fondo);
  color: var(--rechazo);
  font-weight: 700;
}
.quien {
  display: flex;
  align-items: center;
  gap: var(--e-3);
}
.iniciales {
  display: grid;
  place-items: center;
  width: 48px;
  height: 48px;
  flex: none;
  border-radius: var(--radio-m);
  background: var(--fondo-hundido);
  color: var(--texto);
  font-weight: 800;
}
.trabajador h2,
.espera h2 {
  font-size: var(--t-m);
  font-weight: 800;
}
.sub {
  color: var(--texto-2);
  font-size: var(--t-s);
}
.sub .mono {
  font-size: var(--t-xs);
}
.conteo {
  display: flex;
  align-items: baseline;
  gap: var(--e-2);
  margin-top: var(--e-4);
}
.conteo strong {
  font-size: var(--t-conteo);
  font-weight: 800;
  line-height: 1;
  letter-spacing: -0.02em;
}
.conteo span {
  color: var(--texto-2);
  font-weight: 700;
}
.avance {
  height: 10px;
  margin-top: var(--e-3);
  border-radius: var(--radio-pildora);
  background: var(--fondo-hundido);
  overflow: hidden;
}
.avance span {
  display: block;
  height: 100%;
  background: var(--texto-2);
  transform-origin: left;
  transition: transform 240ms var(--salida);
}
.meta {
  margin-top: 6px;
  font-weight: 700;
}
.siguiente {
  margin-top: var(--e-3);
  padding-top: var(--e-3);
  border-top: 1px solid var(--borde);
  font-size: var(--t-s);
  font-weight: 700;
}
.espera {
  display: grid;
  justify-items: center;
  gap: var(--e-2);
  padding: var(--e-8) var(--e-5);
  text-align: center;
}
.espera-icono {
  display: grid;
  place-items: center;
  width: 64px;
  height: 64px;
  border-radius: var(--radio-m);
  background: var(--fondo-hundido);
  color: var(--texto);
}
.espera-icono svg {
  width: 30px;
  height: 30px;
}
/* La última lectura toma el tono de su estado en toda la tarjeta: se lee de un vistazo. */
.lectura {
  display: flex;
  align-items: flex-start;
  gap: var(--e-4);
  padding: var(--e-4) var(--e-5);
  border: 1px solid currentColor;
  border-radius: var(--radio-l);
  animation: paso var(--paso) var(--resorte);
}
.lectura--ok {
  background: var(--ok-fondo);
  color: var(--ok);
}
.lectura--repetida {
  background: var(--repetida-fondo);
  color: var(--repetida);
}
.lectura--rechazo {
  background: var(--rechazo-fondo);
  color: var(--rechazo);
}
.lectura--cola {
  background: var(--cola-fondo);
  color: var(--cola);
}
.lectura-icono {
  width: 32px;
  height: 32px;
  flex: none;
  margin-top: 2px;
}
.lectura-palabra {
  font-size: var(--t-l);
  font-weight: 800;
  line-height: 1.2;
}
.lectura-titulo {
  margin-top: 2px;
  font-size: var(--t-m);
  font-weight: 700;
  color: var(--texto);
}
.lectura-detalle {
  font-size: var(--t-s);
  font-weight: 600;
}
/* «Escanear» siempre a mano, justo encima de la barra inferior. */
.escanear-fijo {
  position: sticky;
  bottom: calc(68px + var(--e-3) + var(--e-2) + env(safe-area-inset-bottom));
  z-index: 1;
  margin-top: var(--e-1);
  padding: var(--e-2) 0;
  background: var(--fondo);
}
@keyframes paso {
  from {
    transform: translateY(6px) scale(0.98);
  }
}
.acciones {
  display: grid;
  gap: var(--e-3);
}
.manual {
  display: grid;
  gap: 6px;
  padding: var(--e-4);
  background: var(--superficie);
  border: 1px solid var(--borde);
  border-radius: var(--radio-l);
}
.manual label {
  font-weight: 800;
  font-size: var(--t-s);
}
.manual-fila {
  display: flex;
  gap: var(--e-2);
}
.manual input {
  flex: 1;
  min-width: 0;
  height: var(--toque);
  padding: 0 var(--e-4);
  border: 1px solid var(--borde-campo);
  border-radius: var(--radio-m);
  font-size: var(--t-m);
  text-transform: uppercase;
}
.manual input[aria-invalid='true'] {
  border-color: var(--rechazo);
}
.manual :deep(.boton--texto) {
  justify-self: start;
}
.error {
  color: var(--rechazo);
  font-size: var(--t-s);
  font-weight: 700;
}
.error:empty {
  display: none;
}
.demo {
  display: grid;
  gap: var(--e-2);
  justify-items: center;
  margin-top: var(--e-2);
  padding: var(--e-4);
  border: 1px dashed var(--borde-campo);
  border-radius: var(--radio-l);
  color: var(--texto-2);
  font-size: var(--t-xs);
  font-weight: 600;
  text-align: center;
}
.recientes {
  margin-top: var(--e-6);
}
.recientes h2 {
  font-size: var(--t-m);
  font-weight: 800;
  margin-bottom: var(--e-2);
}
.recientes ol {
  list-style: none;
  margin: 0;
  padding: 0 var(--e-4);
  background: var(--superficie);
  border: 1px solid var(--borde);
  border-radius: var(--radio-l);
}
.recientes li {
  display: grid;
  grid-template-columns: 1fr auto auto;
  align-items: center;
  gap: var(--e-3);
  min-height: 60px;
  padding: var(--e-2) 0;
  border-bottom: 1px solid var(--borde);
}
.recientes li:last-child {
  border-bottom: 0;
}
.reciente-texto {
  display: grid;
  min-width: 0;
  font-weight: 700;
}
.reciente-texto .sub {
  font-weight: 600;
  font-size: var(--t-xs);
}
.hora {
  color: var(--texto-2);
  font-size: var(--t-xs);
}

/* Pantallas bajas (Android de gama baja, 360 × 640): todo compacto para que la confirmación de
   la última lectura quepa entera encima del «Escanear» fijo. */
@media (max-height: 700px) {
  .marcaje {
    gap: var(--e-2);
  }
  .lugar {
    padding-top: 0;
  }
  .lugar h1 {
    font-size: var(--t-m);
  }
  .conexion {
    padding: 6px var(--e-3);
    font-size: var(--t-xs);
  }
  .tarjeta {
    padding: var(--e-3) var(--e-4);
  }
  .iniciales {
    width: 40px;
    height: 40px;
  }
  .conteo {
    margin-top: var(--e-2);
  }
  .conteo strong {
    font-size: 3.25rem;
  }
  .avance {
    margin-top: var(--e-2);
  }
  .meta {
    margin-top: 4px;
    font-size: var(--t-xs);
  }
  .siguiente {
    display: none;
  }
  .espera {
    padding: var(--e-5) var(--e-4);
  }
  .lectura {
    padding: var(--e-3) var(--e-4);
  }
  .lectura-icono {
    width: 28px;
    height: 28px;
  }
  .lectura-palabra {
    font-size: 1.25rem;
  }
  .lectura-detalle {
    font-size: var(--t-xs);
  }
}
</style>
