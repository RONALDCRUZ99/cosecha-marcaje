<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { CircleAlert, RefreshCw } from 'lucide-vue-next'
import type { TipoEvento } from '@compartido/tipos'
import PlBoton from '@/componentes/PlBoton.vue'
import { panel } from '@/api/admin'
import { useCarga } from '@/composables/useCarga'
import { fechaHora } from '@/utilidades/formato'

const { datos: eventos, cargando, error, cargar } = useCarga(panel.bitacora)
const tipo = ref<'' | TipoEvento>('')
onMounted(() => cargar(300))

const NOMBRE: Record<TipoEvento, string> = {
  'inicio-sesion': 'Inicio de sesión',
  'inicio-sesion-fallido': 'Ingreso fallido',
  'datos-restaurados': 'Datos de ejemplo restaurados',
  'sincronizacion-planilla': 'Sincronización de planilla',
  'perfil-actualizado': 'Perfil de mapeo actualizado',
  'configuracion-integracion': 'Conexión de integración cambiada',
  'configuracion-actualizada': 'Configuración cambiada',
  'lote-campo': 'Lote recibido de campo',
  'reporte-creado': 'Reporte creado',
  'reporte-anulado': 'Reporte anulado',
  'envio-erp': 'Envío al ERP',
  'lectura-trabajador': 'Lectura de fotocheck',
  'lectura-jaba': 'Lectura de jaba',
  'lectura-repetida': 'Lectura repetida',
  'lectura-rechazada': 'Lectura rechazada',
  'jaba-anulada': 'Jaba anulada',
  'envio-reporte': 'Envío de reporte',
}
const USUARIO: Record<string, string> = {
  'U-ADMIN': 'Administración',
  'U-CAMPO': 'Encargado de campo',
}

const tipos = computed(() => [...new Set((eventos.value ?? []).map((e) => e.tipo))])
const visibles = computed(() =>
  (eventos.value ?? []).filter((e) => !tipo.value || e.tipo === tipo.value),
)
const detalle = (d: Record<string, unknown>) =>
  Object.entries(d)
    .filter(([, v]) => v !== null && v !== '')
    .map(([k, v]) => `${k}: ${String(v)}`)
    .join(' · ')
</script>

<template>
  <div class="pagina">
    <header class="pagina-cabecera">
      <div>
        <h1>Bitácora</h1>
        <p>
          Quién hizo qué, desde qué dispositivo y cuándo. Los eventos no se editan ni se borran.
        </p>
      </div>
      <div class="filtros">
        <label class="control">
          Evento
          <select v-model="tipo">
            <option value="">Todos</option>
            <option v-for="t in tipos" :key="t" :value="t">{{ NOMBRE[t] ?? t }}</option>
          </select>
        </label>
        <PlBoton variante="secundario" :cargando="cargando" @click="cargar(300)">
          <template #icono><RefreshCw aria-hidden="true" /></template>
          Actualizar
        </PlBoton>
      </div>
    </header>

    <p v-if="error" class="aviso aviso--error" role="alert">
      <CircleAlert aria-hidden="true" /><span>{{ error }}</span>
    </p>

    <section class="bloque" aria-label="Eventos" :aria-busy="cargando">
      <ul class="lista-compacta solo-celular">
        <li v-for="e in visibles" :key="`c-${e.id}`">
          <div class="linea">
            <span class="titulo">{{ NOMBRE[e.tipo] ?? e.tipo }}</span>
            <span class="detalle">{{ fechaHora(e.fechaHora) }}</span>
          </div>
          <span class="detalle">
            {{ e.usuarioId ? (USUARIO[e.usuarioId] ?? e.usuarioId) : 'Sin identificar' }} ·
            {{ e.dispositivo }}
          </span>
          <span v-if="detalle(e.detalle)" class="detalle">{{ detalle(e.detalle) }}</span>
        </li>
      </ul>
      <div class="tabla-contenedor">
        <table class="tabla tabla--apilable solo-escritorio">
          <thead>
            <tr>
              <th scope="col">Cuándo</th>
              <th scope="col">Evento</th>
              <th scope="col">Usuario · dispositivo</th>
              <th scope="col">Detalle</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="e in visibles" :key="e.id">
              <td data-etiqueta="Cuándo" class="cuando">{{ fechaHora(e.fechaHora) }}</td>
              <td class="cabeza principal">{{ NOMBRE[e.tipo] ?? e.tipo }}</td>
              <td data-etiqueta="Usuario · dispositivo">
                {{ e.usuarioId ? (USUARIO[e.usuarioId] ?? e.usuarioId) : 'Sin identificar' }}
                <span class="secundario">{{ e.dispositivo }}</span>
              </td>
              <td data-etiqueta="Detalle" class="detalle">{{ detalle(e.detalle) || '—' }}</td>
            </tr>
          </tbody>
        </table>
        <p v-if="cargando && !eventos" class="cargando">Cargando…</p>
        <p v-else-if="eventos && visibles.length === 0" class="vacio-tabla">No hay eventos.</p>
      </div>
    </section>
  </div>
</template>

<style scoped>
.cuando {
  white-space: nowrap;
}
.detalle {
  color: var(--texto-2);
  font-size: var(--t-xs);
  max-width: 28rem;
}
</style>
