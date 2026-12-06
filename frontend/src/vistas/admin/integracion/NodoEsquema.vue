<script setup lang="ts">
/**
 * Nodo del lienzo: la "tabla" de un esquema (como en la vista de modelo de Power BI), con un
 * conector por campo. Se arrastra desde la cabecera; las filas seleccionan el campo.
 */
import { computed, inject } from 'vue'
import { Handle, Position } from '@vue-flow/core'
import { ArrowRightLeft, Check, CircleAlert, CircleSlash, GripHorizontal } from 'lucide-vue-next'
import { CLAVE_MAPEADOR, idConector, type CampoNodo, type DatosNodo } from './contexto'
import { esMapeable, tipoLegible, type EstadoCampo } from './mapeador'

const props = defineProps<{ data: DatosNodo }>()
const m = inject(CLAVE_MAPEADOR)!

const esDestino = computed(() => props.data.lado === 'destino')

/** Nombre corto dentro de una lista (`Detalle[].Fecha` → `Fecha`, con sangría). */
function partes(c: CampoNodo) {
  const i = c.ruta.indexOf('[].')
  return i === -1
    ? { nombre: c.ruta, enLista: false }
    : { nombre: c.ruta.slice(i + 3), enLista: true }
}

const ESTADO: Record<EstadoCampo, { texto: string; corto: string; icono: unknown }> = {
  ok: { texto: 'Compatible', corto: '', icono: Check },
  convertir: { texto: 'Requiere conversión', corto: 'Convertir', icono: ArrowRightLeft },
  error: { texto: 'No calza', corto: 'No calza', icono: CircleSlash },
  falta: { texto: 'Obligatorio sin relación', corto: 'Falta', icono: CircleAlert },
  libre: { texto: 'Sin relación', corto: '', icono: null },
}

const estadoDe = (c: CampoNodo): EstadoCampo => m.filas.value.get(c.ruta)?.estado ?? 'libre'

function marcaOrigen(c: CampoNodo): { texto: string; tono: 'nuevo' | 'roto' | 'cambio' } | null {
  if (!props.data.externo) return null
  if (c.fantasma) return { texto: 'Ya no existe', tono: 'roto' }
  if (m.cambios.value.agregados.has(c.ruta)) return { texto: 'Nuevo', tono: 'nuevo' }
  const cambio = m.cambios.value.cambiados.get(c.ruta)
  if (cambio) return { texto: `Antes ${tipoLegible(cambio.antes)}`, tono: 'cambio' }
  return null
}

function elegir(c: CampoNodo) {
  if (esDestino.value) m.seleccionarDestino(c.ruta)
  else m.seleccionarOrigen(c.ruta)
}

const activo = (c: CampoNodo) =>
  esDestino.value ? m.seleccion.value === c.ruta : m.origenesSeleccion.value.has(c.ruta)
</script>

<template>
  <div class="nodo" :class="`nodo--${data.lado}`">
    <header class="nodo-cabecera" title="Arrastrar para mover">
      <span class="nodo-titulo">{{ data.titulo }}</span>
      <span class="nodo-sub mono">{{ data.subtitulo }}</span>
      <GripHorizontal class="asa" aria-hidden="true" />
    </header>
    <ul class="nodo-campos">
      <li v-for="(c, i) in data.campos" :key="c.ruta" class="nodrag">
        <div v-if="!esMapeable(c)" class="grupo">
          <span class="mono">{{ c.ruta }}</span>
          <span class="tipo">{{ c.tipo === 'lista' ? 'lista de registros' : 'objeto' }}</span>
        </div>
        <button
          v-else
          type="button"
          class="campo"
          :class="{
            'campo--activo': activo(c),
            'campo--lista': partes(c).enLista,
            'campo--fantasma': c.fantasma,
          }"
          :aria-pressed="activo(c)"
          @click="elegir(c)"
        >
          <span class="campo-texto">
            <span class="nombre mono">{{ partes(c).nombre }}</span>
            <span class="tipo">
              {{ tipoLegible(c)
              }}<template v-if="esDestino && c.obligatorio"> · obligatorio</template>
            </span>
          </span>
          <span v-if="esDestino" class="estado" :class="`estado--${estadoDe(c)}`">
            <component
              :is="ESTADO[estadoDe(c)].icono"
              v-if="ESTADO[estadoDe(c)].icono"
              aria-hidden="true"
            />
            <span v-if="ESTADO[estadoDe(c)].corto">{{ ESTADO[estadoDe(c)].corto }}</span>
            <span class="solo-lector">{{ ESTADO[estadoDe(c)].texto }}</span>
          </span>
          <span v-else-if="marcaOrigen(c)" class="marca" :class="`marca--${marcaOrigen(c)?.tono}`">
            {{ marcaOrigen(c)?.texto }}
          </span>
        </button>
        <Handle
          v-if="esMapeable(c)"
          :id="idConector(i)"
          :type="esDestino ? 'target' : 'source'"
          :position="esDestino ? Position.Left : Position.Right"
          :connectable="!c.fantasma"
          class="conector"
        />
      </li>
    </ul>
  </div>
</template>

<style scoped>
.nodo {
  width: 300px;
  border: 1px solid var(--borde-campo);
  border-radius: var(--radio-m);
  background: var(--superficie);
  color: var(--texto);
  font-family: var(--fuente);
  text-align: left;
}

.nodo-cabecera {
  display: grid;
  grid-template-columns: 1fr auto;
  gap: 0 var(--e-2);
  padding: var(--e-3) var(--e-4);
  border-bottom: 1px solid var(--borde);
  border-radius: var(--radio-m) var(--radio-m) 0 0;
  background: var(--fondo-hundido);
  cursor: grab;
}

.nodo-cabecera:active {
  cursor: grabbing;
}

.nodo-titulo {
  font-size: var(--t-s);
  font-weight: 800;
}

.nodo-sub {
  grid-row: 2;
  color: var(--texto-2);
  font-size: var(--t-xs);
}

.asa {
  grid-row: 1 / 3;
  align-self: center;
  width: 18px;
  height: 18px;
  color: var(--texto-2);
}

.nodo-campos {
  margin: 0;
  padding: var(--e-1) 0;
  list-style: none;
}

.nodo-campos li {
  position: relative;
}

.grupo {
  display: flex;
  justify-content: space-between;
  gap: var(--e-2);
  padding: var(--e-2) var(--e-4) var(--e-1);
  font-size: var(--t-xs);
  font-weight: 800;
}

.campo {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--e-2);
  width: 100%;
  min-height: 44px;
  padding: var(--e-1) var(--e-4);
  border: 0;
  background: transparent;
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;
}

.campo:hover {
  background: var(--fondo);
}

.campo:focus-visible {
  outline: 2px solid var(--accion);
  outline-offset: -2px;
}

.campo--activo,
.campo--activo:hover {
  background: var(--accion-suave);
}

.campo--lista {
  padding-left: var(--e-8);
}

.campo--fantasma .nombre {
  text-decoration: line-through;
  color: var(--texto-2);
}

.campo-texto {
  display: grid;
  min-width: 0;
}

.nombre {
  overflow: hidden;
  font-size: var(--t-xs);
  font-weight: 700;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.tipo {
  color: var(--texto-2);
  font-size: 0.75rem;
  font-weight: 600;
}

.estado,
.marca {
  display: inline-flex;
  flex: none;
  align-items: center;
  gap: 4px;
  padding: 2px 8px;
  border-radius: var(--radio-pildora);
  font-size: 0.75rem;
  font-weight: 800;
}

.estado svg {
  width: 14px;
  height: 14px;
}

.estado--ok {
  padding: 2px;
  color: var(--ok);
}

.estado--convertir {
  background: var(--repetida-fondo);
  color: var(--repetida);
}

.estado--error,
.estado--falta,
.marca--roto {
  background: var(--rechazo-fondo);
  color: var(--rechazo);
}

.marca--nuevo {
  background: var(--cola-fondo);
  color: var(--cola);
}

.marca--cambio {
  background: var(--repetida-fondo);
  color: var(--repetida);
}

.conector {
  width: 12px;
  height: 12px;
  border: 2px solid var(--superficie);
  background: var(--borde-campo);
}

.nodo--origen .conector {
  right: -7px;
}

.nodo--destino .conector {
  left: -7px;
}
</style>
