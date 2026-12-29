<script setup lang="ts">
/**
 * Gráfico de barras de UNA serie (sin leyenda: el título la nombra). Barras finas ancladas a la
 * línea base, punta redondeada de 6 px, línea de referencia opcional (promedio o meta), al menos 2 px de aire entre barras, etiquetas solo en lo
 * destacado y en el máximo, tooltip al pasar o con el foco, y tabla equivalente para lectores.
 * La geometría se calcula con el ancho real en píxeles (sin estirar el SVG), así la punta
 * redondeada queda redonda en cualquier ancho.
 */
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'

export interface Barra {
  etiqueta: string
  valor: number
  /** Texto largo para el tooltip y la tabla (por defecto, la etiqueta). */
  detalle?: string
  destacado?: boolean
}

const props = withDefaults(
  defineProps<{
    titulo: string
    barras: Barra[]
    formato?: (n: number) => string
    alto?: number
    /** Línea punteada de referencia (p. ej. el promedio de los días anteriores). */
    referencia?: { valor: number; etiqueta: string }
  }>(),
  { formato: (n: number) => n.toLocaleString('es-PE'), alto: 180 },
)

const lienzo = ref<HTMLElement | null>(null)
const ancho = ref(600)
let observador: ResizeObserver | undefined
onMounted(() => {
  if (!lienzo.value) return
  const medir = () => (ancho.value = Math.max(lienzo.value?.clientWidth ?? 600, 1))
  medir()
  if (typeof ResizeObserver !== 'undefined') {
    observador = new ResizeObserver(medir)
    observador.observe(lienzo.value)
  }
})
onBeforeUnmount(() => observador?.disconnect())
const ESPACIO_EJE = 22
const ESPACIO_ARRIBA = 22
const activa = ref<number | null>(null)

const maximo = computed(() =>
  Math.max(1, props.referencia?.valor ?? 0, ...props.barras.map((b) => b.valor)),
)
const indiceMaximo = computed(() => {
  const mayor = Math.max(...props.barras.map((b) => b.valor))
  return props.barras.findIndex((b) => b.valor === mayor)
})
const paso = computed(() => ancho.value / Math.max(props.barras.length, 1))
const anchoBarra = computed(() => Math.max(Math.min(paso.value - 2, 44), 4))
const altoUtil = computed(() => props.alto - ESPACIO_EJE - ESPACIO_ARRIBA)
const yReferencia = computed(() =>
  props.referencia
    ? props.alto - ESPACIO_EJE - (props.referencia.valor / maximo.value) * altoUtil.value
    : null,
)

const geometria = computed(() =>
  props.barras.map((b, i) => {
    const h = b.valor > 0 ? Math.max((b.valor / maximo.value) * altoUtil.value, 4) : 0
    const x = i * paso.value + (paso.value - anchoBarra.value) / 2
    const base = props.alto - ESPACIO_EJE
    return { ...b, i, x, y: base - h, h, base, centro: x + anchoBarra.value / 2 }
  }),
)

/** Rectángulo con solo las esquinas superiores redondeadas (6 px). */
function camino(x: number, y: number, w: number, h: number) {
  if (h <= 0) return ''
  const r = Math.min(6, w / 2, h)
  return `M${x},${y + h} V${y + r} Q${x},${y} ${x + r},${y} H${x + w - r} Q${x + w},${y} ${x + w},${y + r} V${y + h} Z`
}

const conEtiqueta = (i: number) => props.barras[i]?.destacado || i === indiceMaximo.value
</script>

<template>
  <figure class="barras">
    <figcaption class="solo-lector">{{ titulo }}</figcaption>
    <div ref="lienzo" class="lienzo" @mouseleave="activa = null">
      <svg
        :viewBox="`0 0 ${ancho} ${alto}`"
        :style="{ height: `${alto}px` }"
        role="img"
        :aria-label="titulo"
      >
        <line class="base" x1="0" :x2="ancho" :y1="alto - ESPACIO_EJE" :y2="alto - ESPACIO_EJE" />
        <g v-for="g in geometria" :key="g.etiqueta">
          <rect
            class="objetivo"
            :x="g.i * paso"
            y="0"
            :width="paso"
            :height="alto - ESPACIO_EJE"
            @mouseenter="activa = g.i"
          />
          <path
            class="barra"
            :class="{
              'barra--destacada': g.destacado,
              'barra--atenuada': activa !== null && activa !== g.i,
            }"
            :d="camino(g.x, g.y, anchoBarra, g.h)"
          />
        </g>
        <line
          v-if="yReferencia !== null"
          class="referencia"
          x1="0"
          :x2="ancho"
          :y1="yReferencia"
          :y2="yReferencia"
        />
      </svg>
      <div
        v-if="referencia && yReferencia !== null"
        class="referencia-etiqueta"
        :style="{ top: `${(yReferencia / alto) * 100}%` }"
      >
        {{ referencia.etiqueta }} · {{ formato(referencia.valor) }}
      </div>
      <div
        v-for="g in geometria"
        :key="`e-${g.etiqueta}`"
        class="eje"
        :class="{ 'eje--destacado': g.destacado }"
        :style="{ left: `${(g.centro / ancho) * 100}%` }"
      >
        {{ g.etiqueta }}
      </div>
      <div
        v-for="g in geometria.filter((x) => conEtiqueta(x.i) && activa === null)"
        :key="`v-${g.etiqueta}`"
        class="valor"
        :style="{ left: `${(g.centro / ancho) * 100}%`, top: `${(g.y / alto) * 100}%` }"
      >
        {{ formato(g.valor) }}
      </div>
      <button
        v-for="g in geometria"
        :key="`b-${g.etiqueta}`"
        type="button"
        class="foco"
        :style="{ left: `${((g.i * paso) / ancho) * 100}%`, width: `${(paso / ancho) * 100}%` }"
        :aria-label="`${g.detalle ?? g.etiqueta}: ${formato(g.valor)}`"
        @focus="activa = g.i"
        @blur="activa = null"
        @mouseenter="activa = g.i"
      />
      <div
        v-if="activa !== null && geometria[activa]"
        class="tooltip"
        role="presentation"
        :style="{
          left: `${(geometria[activa]!.centro / ancho) * 100}%`,
          top: `${(geometria[activa]!.y / alto) * 100}%`,
        }"
      >
        <strong>{{ formato(geometria[activa]!.valor) }}</strong>
        <span>{{ geometria[activa]!.detalle ?? geometria[activa]!.etiqueta }}</span>
      </div>
    </div>
    <table class="solo-lector">
      <caption>
        {{
          titulo
        }}
      </caption>
      <tbody>
        <tr v-for="b in barras" :key="b.etiqueta">
          <th scope="row">{{ b.detalle ?? b.etiqueta }}</th>
          <td>{{ formato(b.valor) }}</td>
        </tr>
      </tbody>
    </table>
  </figure>
</template>

<style scoped>
/* relative: la tabla para lectores (absoluta) queda contenida aquí; si no, una tabla no respeta
   el alto de 1 px y estira la página. */
.barras {
  position: relative;
  margin: 0;
  padding: 0 var(--e-5) var(--e-4);
}
.lienzo {
  position: relative;
}
svg {
  display: block;
  width: 100%;
  overflow: visible;
}
.base {
  stroke: var(--borde-campo);
  stroke-width: 1;
  vector-effect: non-scaling-stroke;
}
.referencia {
  stroke: var(--texto-2);
  stroke-width: 1.5;
  stroke-dasharray: 5 4;
  vector-effect: non-scaling-stroke;
  pointer-events: none;
}
.referencia-etiqueta {
  position: absolute;
  right: 0;
  transform: translateY(calc(-100% - 4px));
  padding: 2px var(--e-2);
  border-radius: var(--radio-pildora);
  background: var(--superficie-2);
  color: var(--texto-2);
  font-size: var(--t-xs);
  font-weight: 700;
  pointer-events: none;
}
.objetivo {
  fill: transparent;
}
.barra {
  fill: var(--dato);
  transition: opacity var(--paso) ease-out;
}
.barra--destacada {
  stroke: var(--texto);
  stroke-width: 2;
  vector-effect: non-scaling-stroke;
}
.barra--atenuada {
  opacity: 0.45;
}
.eje,
.valor {
  position: absolute;
  transform: translateX(-50%);
  font-size: var(--t-xs);
  white-space: nowrap;
  pointer-events: none;
}
.eje {
  bottom: 0;
  color: var(--texto-2);
  font-weight: 700;
}
.eje--destacado {
  color: var(--texto);
  font-weight: 800;
}
.valor {
  margin-top: -20px;
  color: var(--texto);
  font-weight: 800;
}
.foco {
  position: absolute;
  top: 0;
  bottom: 0;
  padding: 0;
  border: 0;
  background: transparent;
  cursor: default;
}
.foco:focus-visible {
  outline-offset: -3px;
}
.tooltip {
  position: absolute;
  z-index: 2;
  display: grid;
  gap: 1px;
  min-width: 7rem;
  padding: var(--e-2) var(--e-3);
  transform: translate(-50%, calc(-100% - 8px));
  background: var(--texto);
  color: var(--texto-inverso);
  border-radius: var(--radio-s);
  font-size: var(--t-xs);
  pointer-events: none;
}
.tooltip strong {
  font-size: var(--t-s);
}
</style>
