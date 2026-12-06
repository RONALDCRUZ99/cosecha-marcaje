<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { CircleAlert } from 'lucide-vue-next'
import PlEstado from '@/componentes/PlEstado.vue'
import PlRango from '@/componentes/PlRango.vue'
import { panel } from '@/api/admin'
import { useCarga } from '@/composables/useCarga'
import { useRango } from '@/composables/useRango'
import { fecha as fmtFecha, numero, porcentaje } from '@/utilidades/formato'

const { fechas, desde, hasta, valido, iniciar } = useRango()
const { datos: filas, cargando, error, cargar } = useCarga(panel.conciliacion)
const soloRevisar = ref(false)
const tolerancia = ref<number | null>(null)

async function actualizar() {
  if (valido.value) await cargar(desde.value, hasta.value)
}

onMounted(async () => {
  await iniciar()
  const [, configuracion] = await Promise.all([
    actualizar(),
    panel.configuracion().catch(() => null),
  ])
  tolerancia.value = configuracion?.toleranciaConciliacion ?? null
})

const visibles = computed(() =>
  (filas.value ?? []).filter((f) => !soloRevisar.value || f.estado !== 'ok'),
)
const resumen = computed(() => {
  const todas = filas.value ?? []
  return {
    ok: todas.filter((f) => f.estado === 'ok').length,
    revisar: todas.filter((f) => f.estado === 'revisar').length,
    sinParte: todas.filter((f) => f.estado === 'sin-parte').length,
  }
})
</script>

<template>
  <div class="pagina">
    <header class="pagina-cabecera">
      <div>
        <h1>Conciliación</h1>
        <p>
          Jabas escaneadas frente a las estimadas en el parte del encargado<template
            v-if="tolerancia !== null"
          >
            · tolerancia ±{{ tolerancia }} %</template
          >. Datos sintéticos de demostración.
        </p>
      </div>
      <div class="filtros">
        <PlRango
          v-model:desde="desde"
          v-model:hasta="hasta"
          :fechas="fechas"
          @cambio="actualizar"
        />
        <label class="casilla">
          <input v-model="soloRevisar" type="checkbox" />
          Solo lo que no cuadra
        </label>
      </div>
    </header>

    <p v-if="error" class="aviso aviso--error" role="alert">
      <CircleAlert aria-hidden="true" /><span>{{ error }}</span>
    </p>

    <dl v-if="filas" class="cifras cifras--3">
      <div class="cifra">
        <dt>Cuadran</dt>
        <dd>{{ resumen.ok }}</dd>
      </div>
      <div class="cifra">
        <dt>Por revisar</dt>
        <dd>{{ resumen.revisar }}</dd>
      </div>
      <div class="cifra">
        <dt>Sin parte</dt>
        <dd>{{ resumen.sinParte }}</dd>
      </div>
    </dl>

    <section class="bloque" aria-label="Conciliación por día y lote" :aria-busy="cargando">
      <div class="tabla-contenedor">
        <table class="tabla tabla--apilable">
          <thead>
            <tr>
              <th scope="col">Día</th>
              <th scope="col">Lote</th>
              <th scope="col" class="num">Parte</th>
              <th scope="col" class="num">Escaneadas</th>
              <th scope="col" class="num">Diferencia</th>
              <th scope="col">Estado</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="f in visibles" :key="`${f.fecha}-${f.loteId}`">
              <td data-etiqueta="Día">{{ fmtFecha(f.fecha) }}</td>
              <td class="cabeza principal">{{ f.loteNombre }}</td>
              <td data-etiqueta="Parte" class="num">
                {{ f.jabasEstimadas === null ? '—' : numero(f.jabasEstimadas) }}
              </td>
              <td data-etiqueta="Escaneadas" class="num principal">
                {{ numero(f.jabasMarcadas) }}
              </td>
              <td data-etiqueta="Diferencia" class="num">
                {{ porcentaje(f.diferenciaPorcentaje) }}
              </td>
              <td data-etiqueta="Estado">
                <PlEstado
                  :tipo="f.estado === 'ok' ? 'ok' : f.estado === 'revisar' ? 'rechazo' : 'cola'"
                  :texto="
                    f.estado === 'ok' ? 'Cuadra' : f.estado === 'revisar' ? 'Revisar' : 'Sin parte'
                  "
                />
              </td>
            </tr>
          </tbody>
        </table>
        <p v-if="cargando && !filas" class="cargando">Cargando…</p>
        <p v-else-if="filas && visibles.length === 0" class="vacio-tabla">
          {{
            soloRevisar ? 'Todo cuadra en estas fechas.' : 'No hay partes ni jabas en estas fechas.'
          }}
        </p>
      </div>
    </section>
  </div>
</template>

<style scoped>
.casilla {
  display: flex;
  align-items: center;
  gap: var(--e-2);
  min-height: var(--toque-min);
  font-size: var(--t-s);
  font-weight: 700;
}
.casilla input {
  width: 20px;
  height: 20px;
  accent-color: var(--accion);
}
</style>
