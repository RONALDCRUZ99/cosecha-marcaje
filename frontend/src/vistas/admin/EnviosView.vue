<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { RouterLink } from 'vue-router'
import { Ban, CircleAlert, CircleCheck, RefreshCw, Send } from 'lucide-vue-next'
import PlBoton from '@/componentes/PlBoton.vue'
import PlEstado, { type TipoEstado } from '@/componentes/PlEstado.vue'
import { panel, type EnvioErp, type EstadoEnvio, type ResumenReporte } from '@/api/admin'
import { ErrorApi } from '@/api/cliente'
import { fecha as fmtFecha, fechaHora, numero, soles } from '@/utilidades/formato'

const reportes = ref<ResumenReporte[]>([])
const envios = ref<EnvioErp[]>([])
const cargando = ref(true)
const error = ref('')
const ocupado = ref<string | null>(null)
/** Reporte que espera confirmación para anularse (se confirma en la misma fila, sin modal). */
const confirmando = ref<string | null>(null)
const mensaje = ref<{ tipo: 'ok' | 'error'; texto: string } | null>(null)

async function cargar() {
  error.value = ''
  try {
    ;[reportes.value, envios.value] = await Promise.all([panel.reportes(), panel.envios()])
  } catch (e) {
    error.value = e instanceof ErrorApi ? e.message : 'No se pudo cargar la información.'
  } finally {
    cargando.value = false
  }
}
onMounted(cargar)

const ultimoEnvio = computed(() => {
  const m = new Map<string, EnvioErp>()
  for (const e of envios.value) if (!m.has(e.reporteId)) m.set(e.reporteId, e)
  return m
})

const ESTADOS: Record<EstadoEnvio, { tipo: TipoEstado; texto: string }> = {
  pendiente: { tipo: 'cola', texto: 'Sin enviar' },
  enviado: { tipo: 'ok', texto: 'Enviado' },
  rechazado: { tipo: 'rechazo', texto: 'Rechazado' },
  error: { tipo: 'repetida', texto: 'Falló: reintentar' },
  'requiere-revision': { tipo: 'rechazo', texto: 'Revisar mapeo' },
}

async function enviar(r: ResumenReporte) {
  ocupado.value = r.id
  mensaje.value = null
  try {
    const envio = await panel.enviarReporte(r.id)
    mensaje.value = {
      tipo: envio.estado === 'enviado' ? 'ok' : 'error',
      texto: `${r.id}: ${envio.mensaje}`,
    }
  } catch (e) {
    mensaje.value = {
      tipo: 'error',
      texto: e instanceof ErrorApi ? e.message : 'No se pudo enviar.',
    }
  } finally {
    ocupado.value = null
    await cargar()
  }
}

async function anular(r: ResumenReporte) {
  ocupado.value = r.id
  mensaje.value = null
  try {
    await panel.anularReporte(r.id)
    confirmando.value = null
    mensaje.value = {
      tipo: 'ok',
      texto: `${r.id} anulado. Sus fechas quedan libres para un nuevo reporte.`,
    }
  } catch (e) {
    mensaje.value = {
      tipo: 'error',
      texto: e instanceof ErrorApi ? e.message : 'No se pudo anular.',
    }
  } finally {
    ocupado.value = null
    await cargar()
  }
}

function acuse(e: EnvioErp | undefined): string | null {
  const r = e?.respuesta as { NumeroAcuse?: string; Duplicado?: boolean } | undefined
  if (!r?.NumeroAcuse) return null
  return r.Duplicado ? `${r.NumeroAcuse} (reintento reconocido)` : r.NumeroAcuse
}
</script>

<template>
  <div class="pagina">
    <header class="pagina-cabecera">
      <div>
        <h1>Envíos al ERP</h1>
        <p>
          Cada reporte se envía en el formato que espera el ERP. Un reintento nunca duplica el
          envío.
        </p>
      </div>
      <PlBoton variante="secundario" :cargando="cargando" @click="cargar">
        <template #icono><RefreshCw aria-hidden="true" /></template>
        Actualizar
      </PlBoton>
    </header>

    <p v-if="error" class="aviso aviso--error" role="alert">
      <CircleAlert aria-hidden="true" /><span>{{ error }}</span>
    </p>
    <p
      v-if="mensaje"
      class="aviso"
      :class="mensaje.tipo === 'ok' ? 'aviso--ok' : 'aviso--error'"
      role="status"
    >
      <component :is="mensaje.tipo === 'ok' ? CircleCheck : CircleAlert" aria-hidden="true" />
      <span>{{ mensaje.texto }}</span>
    </p>

    <section class="bloque" aria-labelledby="reportes-titulo">
      <div class="bloque-cabecera">
        <h2 id="reportes-titulo">Reportes</h2>
        <p>
          Se crean desde
          <RouterLink :to="{ name: 'preplanilla' }">Pre-planilla</RouterLink>
        </p>
      </div>
      <div class="tabla-contenedor">
        <table class="tabla tabla--apilable">
          <thead>
            <tr>
              <th scope="col">Reporte</th>
              <th scope="col">Período</th>
              <th scope="col" class="num">Jabas</th>
              <th scope="col" class="num">Monto ref.</th>
              <th scope="col">Envío</th>
              <th scope="col"><span class="solo-lector">Acciones</span></th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="r in reportes.slice().reverse()"
              :key="r.id"
              :class="{ anulado: r.estado === 'anulado' }"
            >
              <td class="cabeza">
                <span class="principal mono">{{ r.id }}</span>
                <span class="secundario"
                  >{{ r.trabajadores }} trabajadores · {{ r.lineas }} líneas</span
                >
              </td>
              <td data-etiqueta="Período">
                {{
                  r.desde === r.hasta
                    ? fmtFecha(r.desde)
                    : `${fmtFecha(r.desde)} – ${fmtFecha(r.hasta)}`
                }}
                <span v-if="r.advertencias.length" class="secundario">{{ r.advertencias[0] }}</span>
              </td>
              <td data-etiqueta="Jabas" class="num">{{ numero(r.jabas) }}</td>
              <td data-etiqueta="Monto ref." class="num">{{ soles(r.monto) }}</td>
              <td data-etiqueta="Envío">
                <PlEstado v-if="r.estado === 'anulado'" tipo="cola" texto="Anulado" />
                <template v-else>
                  <PlEstado
                    :tipo="ESTADOS[r.estadoEnvio].tipo"
                    :texto="ESTADOS[r.estadoEnvio].texto"
                  />
                  <span v-if="acuse(ultimoEnvio.get(r.id))" class="secundario">
                    Acuse <span class="mono">{{ acuse(ultimoEnvio.get(r.id)) }}</span>
                  </span>
                </template>
              </td>
              <td data-etiqueta="" class="acciones">
                <div
                  v-if="confirmando === r.id"
                  class="confirmar"
                  role="group"
                  :aria-label="`Confirmar anulación de ${r.id}`"
                >
                  <span>¿Anular {{ r.id }}? Sus fechas quedan libres para otro reporte.</span>
                  <span class="confirmar-botones">
                    <PlBoton variante="secundario" :cargando="ocupado === r.id" @click="anular(r)">
                      <template #icono><Ban aria-hidden="true" /></template>
                      Sí, anular
                    </PlBoton>
                    <PlBoton
                      variante="texto"
                      :desactivado="ocupado !== null"
                      @click="confirmando = null"
                    >
                      Cancelar
                    </PlBoton>
                  </span>
                </div>
                <template v-else-if="r.estado === 'vigente' && r.estadoEnvio !== 'enviado'">
                  <PlBoton
                    :cargando="ocupado === r.id"
                    :desactivado="ocupado !== null"
                    @click="enviar(r)"
                  >
                    <template #icono><Send aria-hidden="true" /></template>
                    {{ r.estadoEnvio === 'pendiente' ? 'Enviar' : 'Reintentar' }}
                  </PlBoton>
                  <PlBoton
                    variante="texto"
                    :desactivado="ocupado !== null"
                    @click="confirmando = r.id"
                  >
                    <template #icono><Ban aria-hidden="true" /></template>
                    Anular
                  </PlBoton>
                </template>
              </td>
            </tr>
          </tbody>
        </table>
        <p v-if="!cargando && reportes.length === 0" class="vacio-tabla">
          Aún no hay reportes. Créelos desde Pre-planilla.
        </p>
      </div>
    </section>

    <section class="bloque" aria-labelledby="historial-titulo">
      <div class="bloque-cabecera">
        <h2 id="historial-titulo">Historial de envíos</h2>
        <p>El más reciente primero</p>
      </div>
      <div class="tabla-contenedor">
        <table class="tabla tabla--apilable">
          <thead>
            <tr>
              <th scope="col">Envío</th>
              <th scope="col">Resultado</th>
              <th scope="col" class="num">Intentos</th>
              <th scope="col">Detalle</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="e in envios" :key="e.id + e.actualizado">
              <td class="cabeza">
                <span class="principal mono">{{ e.id }}</span>
                <span class="secundario"
                  ><span class="mono">{{ e.reporteId }}</span> ·
                  {{ fechaHora(e.actualizado) }}</span
                >
              </td>
              <td data-etiqueta="Resultado">
                <PlEstado :tipo="ESTADOS[e.estado].tipo" :texto="ESTADOS[e.estado].texto" />
              </td>
              <td data-etiqueta="Intentos" class="num">{{ e.intentos }}</td>
              <td data-etiqueta="Detalle">
                {{ e.mensaje }}
                <ul v-if="e.errores.length" class="errores">
                  <li v-for="x in e.errores.slice(0, 5)" :key="x.campo + x.mensaje">
                    <span class="mono">{{ x.campo }}</span
                    >: {{ x.mensaje }}
                  </li>
                  <li v-if="e.errores.length > 5">y {{ e.errores.length - 5 }} más</li>
                </ul>
              </td>
            </tr>
          </tbody>
        </table>
        <p v-if="!cargando && envios.length === 0" class="vacio-tabla">
          Todavía no se envió nada al ERP.
        </p>
      </div>
    </section>
  </div>
</template>

<style scoped>
.acciones {
  white-space: nowrap;
  text-align: right;
}
.acciones :deep(.boton) {
  margin-left: var(--e-2);
}
.confirmar {
  display: grid;
  gap: var(--e-2);
  justify-items: end;
  white-space: normal;
  font-size: var(--t-s);
  font-weight: 700;
  color: var(--rechazo);
}
.confirmar-botones {
  display: flex;
  flex-wrap: wrap;
  gap: var(--e-2);
}
@media (max-width: 640px) {
  .confirmar {
    justify-items: start;
  }
}
.anulado td {
  color: var(--texto-2);
}
.errores {
  margin: 6px 0 0;
  padding-left: var(--e-4);
  color: var(--rechazo);
  font-size: var(--t-xs);
  font-weight: 700;
}
</style>
