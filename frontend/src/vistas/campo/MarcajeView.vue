<script setup lang="ts">
/**
 * Marcaje: todo en una sola ventana. Primero el fotocheck del trabajador, luego sus jabas;
 * otro fotocheck cambia de trabajador. Las lecturas llegan de cualquier fuente de
 * `lectorCodigos` (escáner del equipo, cámara, intent del APK, a mano o el simulador de la
 * demostración) y se guardan primero en el equipo.
 */
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import {
  Check,
  CircleSlash,
  Cloud,
  CloudOff,
  Copy,
  IdCard,
  Keyboard,
  MapPin,
  Package,
  RefreshCw,
  ScanLine,
  Undo2,
  UserRound,
} from 'lucide-vue-next'
import type { MotivoRechazo } from '@compartido/marcaje'
import type { Trabajador } from '@compartido/tipos'
import PlBoton from '@/componentes/PlBoton.vue'
import PlEstado, { type TipoEstado } from '@/componentes/PlEstado.vue'
import { jabasDe } from '@/campo/jornada'
import { pedidosEscaneo } from '@/campo/escaneo'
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
  const resto = meta.value - jabas.value
  return resto > 0
    ? `Faltan ${resto} para la meta de ${meta.value}`
    : `Meta de ${meta.value} alcanzada`
})
const listo = computed(() => !!j.config && j.trabajadores.length > 0)
const faltan = computed(() => Math.max(meta.value - jabas.value, 0))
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

// El botón central de la barra pide escanear: cámara si el equipo tiene, si no, a mano.
watch(pedidosEscaneo, () => {
  if (!ctx.value || !listo.value) return
  if (conCamara.value) camara.value = true
  else void abrirManual()
})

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
    <div class="barra-superior">
      <p class="titulo-pantalla">Marcaje</p>
      <p class="conexion" :class="{ 'conexion--sin': !j.enLinea }" role="status">
        <component
          :is="j.sincronizando ? RefreshCw : j.enLinea ? Cloud : CloudOff"
          aria-hidden="true"
          :stroke-width="2.25"
        />
        <span v-if="j.sincronizando">Enviando…</span>
        <span v-else-if="j.enLinea">
          Con señal · <strong>{{ j.pendientes }}</strong> por enviar
        </span>
        <span v-else>
          Sin señal · <strong>{{ j.pendientes }}</strong> en el equipo
        </span>
      </p>
    </div>

    <p v-if="j.errorDatos" class="aviso-error" role="alert">{{ j.errorDatos }}</p>

    <header v-if="ctx" class="tarjeta lugar">
      <span class="cuadro-icono" aria-hidden="true"><MapPin :stroke-width="2" /></span>
      <div class="lugar-texto">
        <h1>{{ ctx.nombres.fundo }} · {{ ctx.nombres.lote }}</h1>
        <p class="sub">
          <span class="mono">{{ ctx.nombres.centroCosto }}</span> · {{ ctx.nombres.labor }}
        </p>
      </div>
      <RouterLink :to="{ name: 'inicio' }" class="cambiar">Cambiar</RouterLink>
    </header>

    <section v-if="!ctx" class="tarjeta espera" aria-labelledby="sin-lugar-titulo">
      <span class="cuadro-icono cuadro-icono--grande" aria-hidden="true">
        <MapPin :stroke-width="2" />
      </span>
      <h2 id="sin-lugar-titulo">Elija dónde trabaja hoy</h2>
      <p class="sub">Fundo, lote, centro de costo y labor: quedan fijos para cada lectura.</p>
      <RouterLink :to="{ name: 'inicio' }" class="boton-enlace">Elegir lugar de trabajo</RouterLink>
    </section>

    <template v-else>
      <LectorCamara v-if="camara" @leer="(t) => leer(t, 'camara')" @cerrar="camara = false" />

      <section v-if="actual" class="tarjeta trabajador" aria-labelledby="trabajador-nombre">
        <div class="quien">
          <span class="iniciales" aria-hidden="true">{{ iniciales(actual.nombre) }}</span>
          <div class="quien-texto">
            <h2 id="trabajador-nombre">{{ nombreLegible(actual.nombre) }}</h2>
            <p class="sub">
              DNI <span class="mono">{{ actual.identificador }}</span> ·
              {{ tipoPagoLegible(actual) }}
            </p>
          </div>
        </div>

        <div class="cuenta" :class="{ 'cuenta--sin-meta': !meta }">
          <div
            class="medidor"
            :role="meta ? 'progressbar' : undefined"
            :aria-valuenow="meta ? jabas : undefined"
            :aria-valuemin="meta ? 0 : undefined"
            :aria-valuemax="meta || undefined"
            :aria-label="meta ? metaTexto : undefined"
          >
            <svg v-if="meta" viewBox="0 0 160 90" aria-hidden="true">
              <path class="medidor-pista" d="M16 82a64 64 0 0 1 128 0" pathLength="100" />
              <path
                v-if="avance > 0"
                class="medidor-avance"
                d="M16 82a64 64 0 0 1 128 0"
                pathLength="100"
                :stroke-dasharray="`${avance * 100} 100`"
              />
            </svg>
            <p class="conteo">
              <strong>{{ jabas }}</strong>
              <span>{{ meta ? `de ${meta} jabas` : jabas === 1 ? 'jaba hoy' : 'jabas hoy' }}</span>
            </p>
          </div>
          <div v-if="meta" class="mosaicos">
            <p class="mosaico">
              <span>Faltan para la meta</span>
              <strong>{{ faltan }} {{ faltan === 1 ? 'jaba' : 'jabas' }}</strong>
            </p>
            <p class="mosaico">
              <span>Avance del día</span>
              <strong>{{ Math.round(avance * 100) }} %</strong>
            </p>
          </div>
        </div>
        <p class="siguiente">Escanee sus jabas. Otro fotocheck cambia de trabajador.</p>
      </section>

      <section v-else-if="!camara" class="tarjeta espera" aria-labelledby="espera-titulo">
        <span class="cuadro-icono cuadro-icono--grande" aria-hidden="true">
          <IdCard :stroke-width="2" />
        </span>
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
        <span class="lectura-icono" aria-hidden="true">
          <component :is="ICONOS[ultima.estado]" :stroke-width="2.5" />
        </span>
        <div class="lectura-texto">
          <p class="lectura-palabra">{{ ultima.palabra }}</p>
          <p class="lectura-titulo" :class="{ mono: !ultima.esTrabajador }">{{ ultima.titulo }}</p>
          <p class="lectura-detalle">{{ ultima.detalle }} · {{ ultima.hora }}</p>
        </div>
        <button
          v-if="deshacible && ultima.estado === 'ok' && !ultima.esTrabajador"
          type="button"
          class="lectura-deshacer"
          @click="deshacer"
        >
          <Undo2 aria-hidden="true" :stroke-width="2.25" />
          <span
            >Deshacer <span class="solo-lector">{{ deshacible.sku }}</span></span
          >
        </button>
      </section>
      <PlBoton v-else-if="deshacible" variante="texto" class="deshacer-suelto" @click="deshacer">
        <template #icono><Undo2 aria-hidden="true" /></template>
        Deshacer <span class="mono">{{ deshacible.sku }}</span>
      </PlBoton>

      <div class="acciones">
        <p class="lector-listo">
          <span class="cuadro-icono cuadro-icono--chico" aria-hidden="true">
            <ScanLine :stroke-width="2" />
          </span>
          <span>
            {{
              conCamara
                ? 'Toque el botón central para usar la cámara. El escáner del equipo (PDA, USB o Bluetooth) lee sin tocar nada.'
                : 'Use el escáner del equipo (PDA, USB o Bluetooth): lee sin tocar nada.'
            }}
          </span>
        </p>

        <form v-if="manual" class="tarjeta manual" novalidate @submit.prevent="enviarCodigo">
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

        <div class="tarjeta demo">
          <span class="cuadro-icono cuadro-icono--dato" aria-hidden="true">
            <ScanLine :stroke-width="2" />
          </span>
          <p>
            <strong>Demostración</strong>
            Sin escáner ni etiquetas, el simulador entrega lecturas de la planilla sintética.
          </p>
          <PlBoton variante="secundario" :desactivado="!listo" @click="simular">
            Simular una lectura
          </PlBoton>
        </div>
      </div>

      <section v-if="vistas.length > 1" class="recientes" aria-labelledby="recientes-titulo">
        <h2 id="recientes-titulo">Lecturas recientes</h2>
        <ol class="tarjeta">
          <li v-for="l in vistas" :key="l.id">
            <span class="cuadro-icono" :class="`cuadro-icono--${l.estado}`" aria-hidden="true">
              <component :is="l.esTrabajador ? UserRound : Package" :stroke-width="2" />
            </span>
            <span class="reciente-texto">
              <span class="reciente-titulo" :class="{ mono: !l.esTrabajador }">{{ l.titulo }}</span>
              <span class="sub">{{ l.hora }} · {{ l.detalle }}</span>
            </span>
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
.barra-superior {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--e-3);
  padding-top: var(--e-1);
}
.titulo-pantalla {
  font-size: var(--t-l);
  font-weight: 800;
  letter-spacing: -0.02em;
}
.conexion {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-height: 32px;
  padding: 0 var(--e-3);
  border-radius: var(--radio-pildora);
  background: var(--ok-fondo);
  color: var(--ok);
  font-size: var(--t-xs);
  font-weight: 700;
  white-space: nowrap;
}
.conexion--sin {
  background: var(--repetida-fondo);
  color: var(--repetida);
}
.conexion svg {
  width: 16px;
  height: 16px;
  flex: none;
}
.tarjeta {
  background: var(--superficie);
  border-radius: var(--radio-l);
  padding: var(--e-4);
}
.aviso-error {
  padding: var(--e-3) var(--e-4);
  border-radius: var(--radio-m);
  background: var(--rechazo-fondo);
  color: var(--rechazo);
  font-weight: 700;
}
/* Cuadro de ícono: el ícono de línea sobre el tinte de su tono. */
.cuadro-icono {
  display: grid;
  place-items: center;
  width: 40px;
  height: 40px;
  flex: none;
  border-radius: var(--radio-m);
  background: var(--accion-suave);
  color: var(--accion);
}
.cuadro-icono svg {
  width: 20px;
  height: 20px;
}
.cuadro-icono--grande {
  width: 56px;
  height: 56px;
  border-radius: var(--radio-l);
}
.cuadro-icono--grande svg {
  width: 28px;
  height: 28px;
}
.cuadro-icono--chico {
  width: 32px;
  height: 32px;
  border-radius: var(--radio-s);
}
.cuadro-icono--chico svg {
  width: 18px;
  height: 18px;
}
.cuadro-icono--dato {
  background: var(--dato-fondo);
  color: var(--dato);
}
.cuadro-icono--ok {
  background: var(--ok-fondo);
  color: var(--ok);
}
.cuadro-icono--repetida {
  background: var(--repetida-fondo);
  color: var(--repetida);
}
.cuadro-icono--rechazo {
  background: var(--rechazo-fondo);
  color: var(--rechazo);
}
.cuadro-icono--cola {
  background: var(--cola-fondo);
  color: var(--cola);
}
.sub {
  color: var(--texto-2);
  font-size: var(--t-xs);
  font-weight: 600;
}
.sub .mono {
  font-size: var(--t-xs);
}

.lugar {
  display: flex;
  align-items: center;
  gap: var(--e-3);
  padding: var(--e-3);
}
.lugar-texto {
  flex: 1;
  min-width: 0;
}
.lugar h1 {
  font-size: var(--t-m);
  font-weight: 800;
  line-height: 1.25;
}
.cambiar {
  display: inline-flex;
  align-items: center;
  min-height: var(--toque-min);
  padding: 0 var(--e-4);
  border-radius: var(--radio-m);
  background: var(--fondo);
  color: var(--texto);
  font-size: var(--t-s);
  font-weight: 700;
  text-decoration: none;
}
.cambiar:hover {
  background: var(--fondo-hundido);
}
.boton-enlace {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  min-height: var(--toque);
  margin-top: var(--e-3);
  border-radius: var(--radio-m);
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

.quien {
  display: flex;
  align-items: center;
  gap: var(--e-3);
}
.quien-texto {
  min-width: 0;
}
.iniciales {
  display: grid;
  place-items: center;
  width: 48px;
  height: 48px;
  flex: none;
  border-radius: var(--radio-pildora);
  background: var(--accion);
  color: var(--texto-inverso);
  font-weight: 800;
}
.trabajador h2 {
  font-size: var(--t-m);
  font-weight: 800;
  line-height: 1.25;
}
.cuenta {
  display: grid;
  grid-template-columns: 160px minmax(0, 1fr);
  align-items: center;
  gap: var(--e-3);
  margin-top: var(--e-4);
}
.cuenta--sin-meta {
  grid-template-columns: 1fr;
}
.medidor {
  position: relative;
  display: grid;
  min-height: 90px;
}
.medidor svg {
  width: 160px;
  height: 90px;
  fill: none;
  stroke-width: 14;
  stroke-linecap: round;
}
.medidor-pista {
  stroke: var(--fondo-hundido);
}
.medidor-avance {
  stroke: var(--accion);
  transition: stroke-dasharray 240ms var(--salida);
}
.conteo {
  display: grid;
  justify-items: center;
  align-content: end;
}
.medidor svg + .conteo {
  position: absolute;
  inset: 0;
}
.cuenta--sin-meta .conteo {
  justify-items: start;
}
.conteo strong {
  font-size: 2.5rem;
  font-weight: 800;
  line-height: 1;
  letter-spacing: -0.03em;
}
.cuenta--sin-meta .conteo strong {
  font-size: var(--t-conteo);
}
.conteo span {
  color: var(--texto-2);
  font-size: var(--t-xs);
  font-weight: 700;
}
.mosaicos {
  display: grid;
  gap: var(--e-2);
}
.mosaico {
  display: grid;
  padding: var(--e-2) var(--e-3);
  border-radius: var(--radio-m);
  background: var(--superficie-2);
}
.mosaico span {
  color: var(--texto-2);
  font-size: var(--t-xs);
  font-weight: 600;
}
.mosaico strong {
  font-size: var(--t-m);
  font-weight: 800;
}
.siguiente {
  margin-top: var(--e-3);
  padding-top: var(--e-3);
  border-top: 1px solid var(--borde);
  color: var(--texto-2);
  font-size: var(--t-s);
  font-weight: 600;
}
.espera {
  display: grid;
  justify-items: center;
  gap: var(--e-2);
  padding: var(--e-8) var(--e-5);
  text-align: center;
}
.espera h2 {
  font-size: var(--t-m);
  font-weight: 800;
}

/* Última lectura: se lee de lejos y al sol. Sumó y rechazo, franja sólida de su tono; repetida y
   deshecha (no cambian la cuenta), tinte. */
.lectura {
  display: flex;
  align-items: center;
  gap: var(--e-3);
  padding: var(--e-3);
  border-radius: var(--radio-l);
  color: var(--texto-inverso);
  animation: paso var(--paso) var(--salida);
}
.lectura--ok {
  background: var(--ok);
}
.lectura--repetida {
  background: var(--repetida-fondo);
  color: var(--repetida);
}
.lectura--rechazo {
  background: var(--rechazo);
}
.lectura--cola {
  background: var(--cola-fondo);
  color: var(--cola);
}
.lectura--repetida .lectura-icono,
.lectura--cola .lectura-icono {
  background: var(--superficie);
}
.lectura-icono {
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  flex: none;
  border-radius: var(--radio-m);
  background: rgb(255 255 255 / 0.16);
}
.lectura-icono svg {
  width: 24px;
  height: 24px;
}
.lectura-texto {
  flex: 1;
  min-width: 0;
}
.lectura-palabra {
  font-size: var(--t-l);
  font-weight: 800;
  line-height: 1.15;
}
.lectura-titulo {
  font-size: var(--t-s);
  font-weight: 700;
}
.lectura-detalle {
  font-size: var(--t-xs);
  font-weight: 600;
  opacity: 0.92;
}
.lectura-deshacer {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-height: var(--toque-min);
  padding: 0 var(--e-3);
  border: 0;
  border-radius: var(--radio-m);
  background: rgb(255 255 255 / 0.16);
  color: inherit;
  font: inherit;
  font-size: var(--t-s);
  font-weight: 700;
  cursor: pointer;
}
.lectura-deshacer:hover {
  background: rgb(255 255 255 / 0.26);
}
.lectura-deshacer svg {
  width: 18px;
  height: 18px;
}
.deshacer-suelto {
  justify-self: center;
}
@keyframes paso {
  from {
    transform: translateY(6px);
    opacity: 0.6;
  }
}

.acciones {
  display: grid;
  gap: var(--e-3);
}
.lector-listo {
  display: flex;
  align-items: center;
  gap: var(--e-3);
  color: var(--texto-2);
  font-size: var(--t-xs);
  font-weight: 600;
}
.manual {
  display: grid;
  gap: 6px;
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
  background: var(--superficie);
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
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--e-3);
  padding: var(--e-3);
  color: var(--texto-2);
  font-size: var(--t-xs);
  font-weight: 600;
}
.demo p {
  flex: 1;
  min-width: 0;
}
.demo :deep(.boton) {
  flex-basis: 100%;
}
.demo strong {
  display: block;
  color: var(--texto);
  font-size: var(--t-s);
  font-weight: 800;
}

.recientes {
  margin-top: var(--e-3);
}
.recientes h2 {
  margin: 0 2px var(--e-2);
  font-size: var(--t-m);
  font-weight: 800;
}
.recientes ol {
  list-style: none;
  margin: 0;
  padding: 0 var(--e-3);
}
.recientes li {
  display: flex;
  align-items: center;
  gap: var(--e-3);
  min-height: 64px;
  padding: var(--e-2) 0;
  border-bottom: 1px solid var(--borde);
}
.recientes li:last-child {
  border-bottom: 0;
}
.recientes li .cuadro-icono {
  width: 36px;
  height: 36px;
  border-radius: var(--radio-s);
}
.recientes li .cuadro-icono svg {
  width: 18px;
  height: 18px;
}
.reciente-texto {
  display: grid;
  flex: 1;
  min-width: 0;
}
.reciente-titulo {
  font-weight: 700;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* Pantallas bajas (Android de gama baja, 360 × 640): todo más compacto. */
@media (max-height: 700px) {
  .marcaje {
    gap: var(--e-2);
  }
  .tarjeta {
    padding: var(--e-3);
  }
  .iniciales {
    width: 40px;
    height: 40px;
  }
  .cuenta {
    margin-top: var(--e-3);
  }
  .siguiente {
    display: none;
  }
  .espera {
    padding: var(--e-5) var(--e-4);
  }
  .lectura-palabra {
    font-size: 1.25rem;
  }
}
</style>
