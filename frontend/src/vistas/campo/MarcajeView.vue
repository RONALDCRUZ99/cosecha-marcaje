<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import {
  Check,
  CircleSlash,
  Cloud,
  CloudOff,
  Copy,
  IdCard,
  Keyboard,
  ScanLine,
} from 'lucide-vue-next'
import {
  contarJabasDe,
  estadoInicial,
  procesarLectura,
  type MotivoRechazo,
  type ResultadoLectura,
} from '@compartido/marcaje'
import type { Trabajador } from '@compartido/tipos'
import PlBoton from '@/componentes/PlBoton.vue'
import PlEstado, { type TipoEstado } from '@/componentes/PlEstado.vue'
import { api, ErrorApi } from '@/api/cliente'
import { useSesion } from '@/stores/sesion'
import {
  configLecturaDemo,
  contextoDemo,
  guionDeLecturas,
  iniciales,
  META_DEMO,
  nombreLegible,
} from './demo'

interface Lectura {
  id: number
  hora: string
  estado: TipoEstado
  esTrabajador: boolean
  /** Lo que pasó, en una palabra que se lee de lejos. */
  palabra: string
  titulo: string
  detalle: string
}

const ICONOS = { ok: Check, repetida: Copy, rechazo: CircleSlash, cola: Cloud } as const

const MOTIVOS: Record<MotivoRechazo, string> = {
  'sin-contexto': 'Elija lote y labor antes de escanear',
  'formato-desconocido': 'No es un fotocheck ni una etiqueta de jaba',
  'trabajador-no-encontrado': 'Ese fotocheck no está en la planilla',
  'trabajador-no-activo': 'Trabajador cesado o de vacaciones: no se puede marcar',
  'sin-trabajador': 'Primero escanee el fotocheck del trabajador',
  'grupo-vencido': 'Pasó mucho tiempo: vuelva a escanear el fotocheck',
  'sku-de-otro-trabajador': 'Esta jaba ya es de otro trabajador',
}

const sesion = useSesion()
// Puede no haber router (pruebas de componente): por eso el acceso opcional.
const ruta = useRoute() as ReturnType<typeof useRoute> | undefined
const enLinea = ref(typeof navigator === 'undefined' ? true : navigator.onLine)
const actualizarConexion = () => (enLinea.value = navigator.onLine)
const trabajadores = ref<Trabajador[]>([])
const cargandoPlanilla = ref(true)
const errorCarga = ref('')
const estado = ref(estadoInicial(contextoDemo))
const lecturas = ref<Lectura[]>([])
const enCola = ref(0)
const anuncio = ref('')
const guion = ref<string[]>([])
const pasoGuion = ref(0)
let secuencia = 0

const manual = ref(false)
const codigo = ref('')
const errorCodigo = ref('')
const campoCodigo = ref<HTMLInputElement | null>(null)

const porIdentificador = computed(
  () => new Map(trabajadores.value.map((t) => [t.identificador, t])),
)
const actual = computed(() => {
  const id = estado.value.grupo?.trabajadorId
  return id ? trabajadores.value.find((t) => t.id === id) : undefined
})
const jabas = computed(() => (actual.value ? contarJabasDe(estado.value, actual.value.id) : 0))
const avance = computed(() => Math.min(jabas.value / META_DEMO, 1))
const metaTexto = computed(() => {
  const faltan = META_DEMO - jabas.value
  return faltan > 0
    ? `Faltan ${faltan} para la meta de ${META_DEMO}`
    : `Meta de ${META_DEMO} alcanzada`
})
const ultima = computed(() => lecturas.value[0])

onMounted(async () => {
  window.addEventListener('online', actualizarConexion)
  window.addEventListener('offline', actualizarConexion)
  try {
    trabajadores.value = await api<Trabajador[]>('/api/trabajadores', { token: sesion.token })
    guion.value = guionDeLecturas(trabajadores.value)
  } catch (e) {
    errorCarga.value =
      e instanceof ErrorApi ? e.message : 'No se pudo cargar la planilla de trabajadores.'
  } finally {
    cargandoPlanilla.value = false
  }
  // Solo en desarrollo: ?pasos=N avanza N lecturas del guion (capturas y pruebas manuales).
  const pasos = Number(ruta?.query.pasos)
  if (import.meta.env.DEV && Number.isInteger(pasos)) {
    for (let i = 0; i < Math.min(pasos, 50); i++) escanear()
  }
})

onBeforeUnmount(() => {
  window.removeEventListener('online', actualizarConexion)
  window.removeEventListener('offline', actualizarConexion)
})

function hora() {
  // Espacio duro dentro de «p. m.» para que no se parta en dos líneas.
  return new Date()
    .toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit' })
    .replace(/\s(?=m\.)/, '\u00a0')
}

function describir(r: ResultadoLectura): Omit<Lectura, 'id' | 'hora'> {
  switch (r.tipo) {
    case 'trabajador':
      return {
        estado: 'ok',
        esTrabajador: true,
        palabra: 'Trabajador listo',
        titulo: nombreLegible(r.trabajador.nombre),
        detalle: 'Trabajador listo: ahora escanee sus jabas',
      }
    case 'jaba':
      return {
        estado: 'ok',
        esTrabajador: false,
        palabra: 'Sumó',
        titulo: r.jaba.sku,
        detalle: 'Una jaba más para el trabajador',
      }
    case 'repetida':
      return {
        estado: 'repetida',
        esTrabajador: false,
        palabra: 'Repetida',
        titulo: r.sku,
        detalle: 'Ya estaba registrada (otro lado de la jaba): no suma',
      }
    case 'rechazada':
      return {
        estado: 'rechazo',
        esTrabajador: false,
        palabra: 'Rechazada',
        titulo: r.texto,
        detalle: MOTIVOS[r.motivo],
      }
  }
}

function leer(texto: string) {
  const { estado: nuevo, resultado } = procesarLectura(
    estado.value,
    { texto, fechaHora: new Date().toISOString().slice(0, 19), origen: 'qr' },
    {
      config: configLecturaDemo,
      buscarTrabajador: (id) => porIdentificador.value.get(id),
      nuevoId: () => `web-${Date.now()}-${++secuencia}`,
    },
  )
  estado.value = nuevo
  if (resultado.tipo === 'jaba') enCola.value++
  const lectura: Lectura = { ...describir(resultado), id: ++secuencia, hora: hora() }
  lecturas.value = [lectura, ...lecturas.value].slice(0, 8)
  anuncio.value =
    resultado.tipo === 'jaba'
      ? `Jaba registrada. ${jabas.value} jabas.`
      : `${lectura.titulo}. ${lectura.detalle}.`
}

/** Demostración: entrega la siguiente lectura del guion, como lo haría el escáner. */
function escanear() {
  if (guion.value.length === 0) return
  leer(guion.value[pasoGuion.value % guion.value.length]!)
  pasoGuion.value++
}

async function abrirManual() {
  manual.value = true
  errorCodigo.value = ''
  await nextTick()
  campoCodigo.value?.focus()
}

function enviarCodigo() {
  const texto = codigo.value.trim().toUpperCase()
  if (!texto) {
    errorCodigo.value = 'Escriba el DNI del trabajador o el código de la jaba.'
    return
  }
  leer(texto)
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
    <header class="lugar">
      <h1>{{ contextoDemo.fundo }} · {{ contextoDemo.lote }}</h1>
      <p class="detalle-lugar">
        <span class="mono">{{ contextoDemo.centroCosto }}</span> · {{ contextoDemo.labor }}
      </p>
    </header>

    <p class="conexion" role="status">
      <component :is="enLinea ? Cloud : CloudOff" aria-hidden="true" :stroke-width="2.25" />
      <span v-if="enLinea">
        Con señal · <strong>{{ enCola }}</strong> {{ enCola === 1 ? 'lectura' : 'lecturas' }} por
        enviar
      </span>
      <span v-else>
        Sin señal · <strong>{{ enCola }}</strong>
        {{ enCola === 1 ? 'lectura guardada' : 'lecturas guardadas' }} en el equipo
      </span>
    </p>

    <p v-if="errorCarga" class="tarjeta aviso-error" role="alert">{{ errorCarga }}</p>

    <section v-if="actual" class="tarjeta trabajador" aria-labelledby="trabajador-nombre">
      <div class="quien">
        <span class="iniciales" aria-hidden="true">{{ iniciales(actual.nombre) }}</span>
        <div>
          <h2 id="trabajador-nombre">{{ nombreLegible(actual.nombre) }}</h2>
          <p class="sub">
            <span class="mono">DNI {{ actual.identificador }}</span> · {{ tipoPagoLegible(actual) }}
          </p>
        </div>
      </div>
      <p class="conteo">
        <strong>{{ jabas }}</strong>
        <span>{{ jabas === 1 ? 'jaba' : 'jabas' }} en esta jornada</span>
      </p>
      <div
        class="avance"
        role="progressbar"
        :aria-valuenow="jabas"
        aria-valuemin="0"
        :aria-valuemax="META_DEMO"
        :aria-label="metaTexto"
      >
        <span :style="{ transform: `scaleX(${avance})` }" />
      </div>
      <p class="sub meta">{{ metaTexto }}</p>
      <p class="siguiente">
        Escanee sus jabas. Para cambiar de trabajador, escanee otro fotocheck.
      </p>
    </section>

    <section v-else class="tarjeta espera" aria-labelledby="espera-titulo">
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

    <div class="escanear-fijo">
      <PlBoton
        tamano="campo"
        ancho
        :cargando="cargandoPlanilla"
        :desactivado="guion.length === 0"
        @click="escanear"
      >
        <template v-if="!cargandoPlanilla" #icono><ScanLine aria-hidden="true" /></template>
        {{ cargandoPlanilla ? 'Cargando planilla…' : 'Escanear' }}
      </PlBoton>
    </div>

    <div class="acciones">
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

      <p class="demo">
        Demostración: «Escanear» simula el lector con la planilla sintética de ejemplo.
      </p>
    </div>

    <section v-if="lecturas.length" class="recientes" aria-labelledby="recientes-titulo">
      <h2 id="recientes-titulo">Lecturas recientes</h2>
      <ol>
        <li v-for="l in lecturas" :key="l.id">
          <span class="reciente-texto">
            <span :class="{ mono: !l.esTrabajador }">{{ l.titulo }}</span>
            <span class="sub">{{ l.detalle }}</span>
          </span>
          <span class="hora">{{ l.hora }}</span>
          <PlEstado :tipo="l.estado" :texto="l.esTrabajador ? 'Trabajador' : undefined" />
        </li>
      </ol>
    </section>

    <p class="solo-lector" aria-live="polite">{{ anuncio }}</p>
  </div>
</template>

<style scoped>
.marcaje {
  display: grid;
  gap: var(--e-3);
}
.lugar {
  padding-top: var(--e-2);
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
  color: var(--texto-2);
  font-size: var(--t-xs);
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
