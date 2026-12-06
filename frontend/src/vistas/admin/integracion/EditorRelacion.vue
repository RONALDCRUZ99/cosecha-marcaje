<script setup lang="ts">
/**
 * Editor de la relación de un campo de destino: de dónde sale el valor (campo de la API o
 * valor fijo), conversiones en orden, equivalencias de valores y valor si viene vacío.
 * Cada cambio emite la relación completa; el semáforo se recalcula en la vista.
 */
import { computed } from 'vue'
import { Lightbulb, Plus, Trash2, X } from 'lucide-vue-next'
import type { CampoEsquema, Relacion, Transformacion } from '@compartido/mapeo/tipos'
import PlBoton from '@/componentes/PlBoton.vue'
import PlEstado from '@/componentes/PlEstado.vue'
import {
  CONVERSIONES,
  conversionLegible,
  escribirValor,
  esMapeable,
  FORMATOS_FECHA,
  leerValor,
  PRESENTACION_ESTADO,
  tipoLegible,
  valoresEnMuestra,
  type FilaDestino,
} from './mapeador'

const props = defineProps<{
  fila: FilaDestino
  camposOrigen: CampoEsquema[]
  muestra: unknown[]
  /** Nombre del sistema de origen («API de planilla», «PickLog»). */
  sistemaOrigen: string
}>()
const emit = defineEmits<{
  cambiar: [relacion: Relacion | null]
  sugerencia: []
}>()

const FIJO = '__fijo__'
const destino = computed(() => props.fila.campo)
const relacion = computed(() => props.fila.relacion)
const estado = computed(() => PRESENTACION_ESTADO[props.fila.estado])

/** Solo campos del mismo nivel: un campo de lista sale de una lista de origen. */
const opciones = computed(() => {
  const enLista = destino.value.ruta.includes('[]')
  return props.camposOrigen.filter((c) => esMapeable(c) && c.ruta.includes('[]') === enLista)
})
/** Origen guardado que la API ya no trae: se muestra para que se entienda qué hay que cambiar. */
const origenPerdido = computed(() => {
  const o = relacion.value?.origen
  return o !== undefined && !opciones.value.some((c) => c.ruta === o) ? o : undefined
})

const mensaje = computed(
  () =>
    props.fila.errores[0] ??
    props.fila.evaluacion?.mensaje ??
    'Une este campo con uno de origen en el lienzo, elígelo aquí o escribe un valor fijo.',
)

function cambiar(cambios: Partial<Relacion>) {
  const base: Relacion = relacion.value ?? { destino: destino.value.ruta }
  const nueva: Relacion = { ...base, ...cambios }
  for (const k of Object.keys(nueva) as (keyof Relacion)[]) {
    if (nueva[k] === undefined) delete nueva[k]
  }
  emit('cambiar', nueva)
}

const fuente = computed({
  get: () => relacion.value?.origen ?? (relacion.value?.constante !== undefined ? FIJO : ''),
  set: (v: string) => {
    if (v === '') emit('cambiar', null)
    else if (v === FIJO) cambiar({ origen: undefined, constante: relacion.value?.constante ?? '' })
    else cambiar({ origen: v, constante: undefined })
  },
})

const constante = computed({
  get: () => escribirValor(relacion.value?.constante),
  set: (v: string) => cambiar({ constante: leerValor(v, destino.value) ?? '' }),
})

const porDefecto = computed({
  get: () => escribirValor(relacion.value?.porDefecto),
  set: (v: string) => {
    const valor = leerValor(v, destino.value)
    cambiar({ porDefecto: valor === null ? undefined : valor })
  },
})

// ── Conversiones ────────────────────────────────────────────────────────────

const conversiones = computed(() => relacion.value?.transformaciones ?? [])

function fijarConversiones(lista: Transformacion[]) {
  cambiar({ transformaciones: lista.length ? lista : undefined })
}

function agregarConversion(evento: Event) {
  const select = evento.target as HTMLSelectElement
  const elegida = CONVERSIONES[Number(select.value)]
  select.value = ''
  if (elegida) fijarConversiones([...conversiones.value, elegida.crear()])
}

function editarConversion(i: number, cambios: Partial<Transformacion>) {
  fijarConversiones(
    conversiones.value.map((t, j) => (j === i ? ({ ...t, ...cambios } as Transformacion) : t)),
  )
}

const entero = (v: string, min: number, max: number) =>
  Math.min(Math.max(Math.trunc(Number(v)) || 0, min), max)

const sugerenciaConversion = computed(() =>
  props.fila.evaluacion?.estado === 'requiere-transformacion'
    ? props.fila.evaluacion.sugerencia
    : undefined,
)

// ── Equivalencias ───────────────────────────────────────────────────────────

const equivalencias = computed(() => relacion.value?.equivalencias ?? [])

function fijarEquivalencias(lista: NonNullable<Relacion['equivalencias']>) {
  cambiar({ equivalencias: lista.length ? lista : undefined })
}

const enMuestra = computed(() =>
  relacion.value?.origen ? valoresEnMuestra(props.muestra, relacion.value.origen) : [],
)
/**
 * Los valores de la muestra sirven de pista cuando parecen códigos: se repiten entre registros
 * o ya hay equivalencias. Un DNI o un nombre (todos distintos) no se traduce con una tabla.
 */
const pareceCodigo = computed(
  () =>
    equivalencias.value.length > 0 ||
    (enMuestra.value.length > 0 && enMuestra.value.length < props.muestra.length),
)
const faltanEnTabla = computed(() =>
  pareceCodigo.value
    ? enMuestra.value.filter((v) => v !== null && !equivalencias.value.some((e) => e.origen === v))
    : [],
)
</script>

<template>
  <section class="editor" aria-labelledby="editor-titulo">
    <header class="editor-cabecera">
      <h3 id="editor-titulo" class="mono" tabindex="-1">{{ destino.ruta }}</h3>
      <p class="secundario">
        {{ tipoLegible(destino) }} · {{ destino.obligatorio ? 'obligatorio' : 'opcional' }}
        <template v-if="destino.descripcion"> · {{ destino.descripcion }}</template>
      </p>
      <PlEstado :tipo="estado.tipo" :texto="estado.texto" :icono="estado.icono" />
      <p class="mensaje">{{ mensaje }}</p>
    </header>

    <div v-if="fila.sugerencia" class="aviso aviso--info sugerencia">
      <Lightbulb aria-hidden="true" />
      <span>
        Sugerencia: <span class="mono">{{ fila.sugerencia.origen }}</span>
        <template v-if="fila.sugerencia.transformaciones?.length">
          con {{ fila.sugerencia.transformaciones.map(conversionLegible).join(', ') }}
        </template>
      </span>
      <PlBoton variante="secundario" @click="emit('sugerencia')">Usar sugerencia</PlBoton>
    </div>
    <div v-else-if="sugerenciaConversion" class="aviso aviso--alerta sugerencia">
      <Lightbulb aria-hidden="true" />
      <span>Falta convertir: {{ sugerenciaConversion.map(conversionLegible).join(', ') }}</span>
      <PlBoton
        variante="secundario"
        @click="fijarConversiones([...conversiones, ...sugerenciaConversion])"
      >
        Agregar conversión
      </PlBoton>
    </div>

    <label class="control">
      Viene de ({{ sistemaOrigen }})
      <select v-model="fuente">
        <option value="">Sin relación</option>
        <option :value="FIJO">Valor fijo</option>
        <option v-if="origenPerdido" :value="origenPerdido" disabled>
          {{ origenPerdido }} · ya no existe en la API
        </option>
        <option v-for="c in opciones" :key="c.ruta" :value="c.ruta">
          {{ c.ruta }} · {{ tipoLegible(c) }}
        </option>
      </select>
    </label>

    <label v-if="fuente === FIJO" class="control">
      Valor fijo
      <input v-model.lazy="constante" type="text" autocomplete="off" />
    </label>

    <template v-if="relacion">
      <fieldset class="grupo">
        <legend>Conversiones</legend>
        <p v-if="!conversiones.length" class="secundario">
          El valor pasa tal cual. Las conversiones se aplican en orden.
        </p>
        <ol v-else class="conversiones">
          <li v-for="(t, i) in conversiones" :key="i">
            <span class="conversion-nombre">{{ conversionLegible(t) }}</span>
            <span v-if="t.tipo === 'fecha'" class="parametros">
              <label class="parametro">
                <span>De</span>
                <select
                  :value="t.desde"
                  @change="
                    editarConversion(i, {
                      desde: ($event.target as HTMLSelectElement).value as never,
                    })
                  "
                >
                  <option v-for="f in FORMATOS_FECHA" :key="f">{{ f }}</option>
                </select>
              </label>
              <label class="parametro">
                <span>A</span>
                <select
                  :value="t.hacia"
                  @change="
                    editarConversion(i, {
                      hacia: ($event.target as HTMLSelectElement).value as never,
                    })
                  "
                >
                  <option v-for="f in FORMATOS_FECHA" :key="f">{{ f }}</option>
                </select>
              </label>
            </span>
            <span v-else-if="t.tipo === 'rellenarIzquierda'" class="parametros">
              <label class="parametro">
                <span>Largo</span>
                <input
                  :value="t.largo"
                  type="number"
                  min="1"
                  max="50"
                  @change="
                    editarConversion(i, {
                      largo: entero(($event.target as HTMLInputElement).value, 1, 50),
                    })
                  "
                />
              </label>
              <label class="parametro">
                <span>Relleno con</span>
                <input
                  :value="t.caracter"
                  maxlength="1"
                  @change="
                    editarConversion(i, {
                      caracter: ($event.target as HTMLInputElement).value || '0',
                    })
                  "
                />
              </label>
            </span>
            <span
              v-else-if="t.tipo === 'redondear' || t.tipo === 'minutosAHoras'"
              class="parametros"
            >
              <label class="parametro">
                <span>Decimales</span>
                <input
                  :value="t.decimales"
                  type="number"
                  min="0"
                  max="6"
                  @change="
                    editarConversion(i, {
                      decimales: entero(($event.target as HTMLInputElement).value, 0, 6),
                    })
                  "
                />
              </label>
            </span>
            <button
              type="button"
              class="quitar"
              :aria-label="`Quitar conversión ${conversionLegible(t)}`"
              @click="fijarConversiones(conversiones.filter((_, j) => j !== i))"
            >
              <X aria-hidden="true" />
            </button>
          </li>
        </ol>
        <label class="control">
          <span class="solo-lector">Agregar conversión</span>
          <select @change="agregarConversion">
            <option value="">Agregar conversión…</option>
            <option v-for="(c, i) in CONVERSIONES" :key="c.nombre" :value="i">
              {{ c.nombre }}
            </option>
          </select>
        </label>
      </fieldset>

      <fieldset v-if="relacion.origen" class="grupo">
        <legend>Equivalencias de valores</legend>
        <p class="secundario">
          Traduce códigos de la API a los valores que espera el destino (p. ej. A → activo).
        </p>
        <table v-if="equivalencias.length" class="equivalencias">
          <thead>
            <tr>
              <th scope="col">En el origen</th>
              <th scope="col">En el destino</th>
              <th scope="col"><span class="solo-lector">Quitar</span></th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(e, i) in equivalencias" :key="i">
              <td>
                <input
                  :value="escribirValor(e.origen)"
                  class="mono"
                  aria-label="Valor en el origen"
                  @change="
                    fijarEquivalencias(
                      equivalencias.map((x, j) =>
                        j === i
                          ? { ...x, origen: leerValor(($event.target as HTMLInputElement).value) }
                          : x,
                      ),
                    )
                  "
                />
              </td>
              <td>
                <input
                  :value="escribirValor(e.destino)"
                  class="mono"
                  aria-label="Valor en el destino"
                  @change="
                    fijarEquivalencias(
                      equivalencias.map((x, j) =>
                        j === i
                          ? {
                              ...x,
                              destino: leerValor(
                                ($event.target as HTMLInputElement).value,
                                destino,
                              ),
                            }
                          : x,
                      ),
                    )
                  "
                />
              </td>
              <td>
                <button
                  type="button"
                  class="quitar"
                  :aria-label="`Quitar equivalencia ${escribirValor(e.origen)}`"
                  @click="fijarEquivalencias(equivalencias.filter((_, j) => j !== i))"
                >
                  <Trash2 aria-hidden="true" />
                </button>
              </td>
            </tr>
          </tbody>
        </table>
        <p v-if="pareceCodigo && enMuestra.length" class="secundario">
          En la muestra: <span class="mono">{{ enMuestra.map(escribirValor).join(' · ') }}</span>
        </p>
        <div class="acciones-grupo">
          <PlBoton
            variante="texto"
            @click="fijarEquivalencias([...equivalencias, { origen: '', destino: '' }])"
          >
            <template #icono><Plus aria-hidden="true" /></template>
            Agregar equivalencia
          </PlBoton>
          <PlBoton
            v-if="faltanEnTabla.length"
            variante="texto"
            @click="
              fijarEquivalencias([
                ...equivalencias,
                ...faltanEnTabla.map((v) => ({ origen: v, destino: null })),
              ])
            "
          >
            <template #icono><Plus aria-hidden="true" /></template>
            Agregar los {{ faltanEnTabla.length }} de la muestra
          </PlBoton>
        </div>
      </fieldset>

      <label v-if="relacion.origen" class="control">
        Valor si viene vacío
        <input
          v-model.lazy="porDefecto"
          type="text"
          autocomplete="off"
          placeholder="Ninguno: queda vacío"
        />
      </label>

      <PlBoton variante="texto" class="quitar-relacion" @click="emit('cambiar', null)">
        <template #icono><Trash2 aria-hidden="true" /></template>
        Quitar relación
      </PlBoton>
    </template>
  </section>
</template>

<style scoped>
.editor {
  display: grid;
  gap: var(--e-4);
  align-content: start;
}

.editor-cabecera {
  display: grid;
  gap: var(--e-2);
  justify-items: start;
}

.editor-cabecera h3 {
  margin: 0;
  font-size: var(--t-m);
  overflow-wrap: anywhere;
}

.editor-cabecera p {
  margin: 0;
}

.mensaje {
  font-size: var(--t-s);
  font-weight: 600;
}

.secundario {
  margin: 0;
  color: var(--texto-2);
  font-size: var(--t-xs);
  font-weight: 600;
}

.sugerencia {
  flex-wrap: wrap;
}

.sugerencia > span {
  flex: 1 1 12rem;
}

.control {
  display: grid;
}

.control select,
.control input {
  width: 100%;
  min-width: 0;
}

.grupo {
  display: grid;
  gap: var(--e-3);
  min-width: 0;
  margin: 0;
  padding: var(--e-4) 0 0;
  border: 0;
  /* Línea con sombra y leyenda flotante: el borde de un fieldset se corta en la leyenda. */
  box-shadow: inset 0 1px 0 var(--borde);
}

.grupo legend {
  float: left;
  width: 100%;
  padding: 0;
  font-size: var(--t-s);
  font-weight: 800;
}

.conversiones {
  display: grid;
  gap: var(--e-2);
  margin: 0;
  padding: 0;
  list-style: none;
  counter-reset: paso;
}

.conversiones li {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: center;
  gap: var(--e-2);
  padding: var(--e-2) var(--e-2) var(--e-2) var(--e-3);
  border: 1px solid var(--borde);
  border-radius: var(--radio-s);
  counter-increment: paso;
}

.conversion-nombre {
  min-width: 0;
  font-size: var(--t-s);
  font-weight: 700;
}

.conversion-nombre::before {
  content: counter(paso) '. ';
  color: var(--texto-2);
}

.parametros {
  grid-column: 1;
  grid-row: 2;
  display: flex;
  flex-wrap: wrap;
  gap: var(--e-2);
}

.parametro {
  display: grid;
  flex: 1 1 7rem;
  gap: 2px;
  min-width: 0;
  color: var(--texto-2);
  font-size: 0.75rem;
  font-weight: 800;
}

.parametro:has(input[type='number']),
.parametro:has(input[maxlength='1']) {
  flex: 0 0 auto;
}

#editor-titulo:focus-visible {
  outline: 2px solid var(--accion);
  outline-offset: 4px;
  border-radius: 4px;
}

.parametros select,
.parametros input,
.equivalencias input {
  height: 40px;
  min-width: 0;
  padding: 0 var(--e-2);
  border: 1px solid var(--borde-campo);
  border-radius: var(--radio-s);
  background: var(--superficie);
  color: var(--texto);
  font: inherit;
  font-size: var(--t-xs);
  font-weight: 700;
}

/* Va después de la regla compartida: si no, su `background` borra el chevron. */
/* Mismo chevron de trazo Lucide que los selectores del panel, no la flecha del navegador */
.parametros select {
  width: 100%;
  appearance: none;
  padding-right: 2rem;
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%2350473E' stroke-width='2.25' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E");
  background-repeat: no-repeat;
  background-position: right 8px center;
  background-size: 16px;
  font-family: var(--fuente-mono);
  cursor: pointer;
}

.parametros input[type='number'] {
  width: 4.5rem;
}

.parametros input[maxlength='1'] {
  width: 3rem;
  text-align: center;
}

.quitar {
  display: inline-grid;
  place-items: center;
  width: 40px;
  height: 40px;
  border: 0;
  border-radius: var(--radio-pildora);
  background: transparent;
  color: var(--texto-2);
  cursor: pointer;
}

.quitar:hover {
  background: var(--rechazo-fondo);
  color: var(--rechazo);
}

.quitar:focus-visible {
  outline: 2px solid var(--accion);
  outline-offset: 2px;
}

.quitar svg {
  width: 18px;
  height: 18px;
}

.equivalencias {
  width: 100%;
  border-collapse: collapse;
  table-layout: fixed;
}

.equivalencias th {
  padding: 0 var(--e-1) var(--e-1);
  color: var(--texto-2);
  font-size: var(--t-xs);
  font-weight: 800;
  text-align: left;
}

.equivalencias th:last-child {
  width: 48px;
}

.equivalencias td {
  padding: var(--e-1);
}

.equivalencias input {
  width: 100%;
}

.acciones-grupo {
  display: flex;
  flex-wrap: wrap;
  gap: var(--e-2);
}

.quitar-relacion {
  justify-self: start;
}
</style>
