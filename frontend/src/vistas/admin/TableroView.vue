<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { RouterLink } from 'vue-router'
import { CircleAlert, RefreshCw } from 'lucide-vue-next'
import PlBarras from '@/componentes/PlBarras.vue'
import PlBoton from '@/componentes/PlBoton.vue'
import PlEstado from '@/componentes/PlEstado.vue'
import { panel } from '@/api/admin'
import { useCarga } from '@/composables/useCarga'
import { fecha as fmtFecha, fechaCorta, kg, numero, porcentaje, soles } from '@/utilidades/formato'

const { datos: t, cargando, error, cargar } = useCarga(panel.tablero)
const fechaElegida = ref<string>()

onMounted(async () => {
  const r = await cargar()
  if (r) fechaElegida.value = r.fecha
})

function cambiarFecha() {
  cargar(fechaElegida.value)
}

const nombreFundo = computed(() => new Map((t.value?.porFundo ?? []).map((f) => [f.id, f.nombre])))

const barrasHora = computed(() =>
  (t.value?.porHora ?? []).map((h) => ({
    etiqueta: `${h.hora}h`,
    detalle: `De ${h.hora}:00 a ${h.hora}:59`,
    valor: h.jabas,
  })),
)
const barrasDias = computed(() =>
  (t.value?.ultimosDias ?? []).map((d) => ({
    // Etiqueta corta (dd/mm) para que no se pisen en celular; el día completo va en el detalle.
    etiqueta: fmtFecha(d.fecha).slice(0, 5),
    detalle: fechaCorta(d.fecha),
    valor: d.jabas,
    destacado: d.fecha === t.value?.fecha,
  })),
)
const promedioSemana = computed(() => {
  const dias = (t.value?.ultimosDias ?? []).filter((d) => d.fecha !== t.value?.fecha)
  return dias.length ? Math.round(dias.reduce((s, d) => s + d.jabas, 0) / dias.length) : null
})
const variacion = computed(() =>
  promedioSemana.value && t.value
    ? Math.round(((t.value.totales.jabas - promedioSemana.value) / promedioSemana.value) * 1000) /
      10
    : null,
)
const alertas = computed(() => {
  const a = t.value?.alertas
  if (!a) return []
  const lista: { texto: string; ruta: string }[] = []
  if (a.lotesPorRevisar)
    lista.push({
      texto: `${a.lotesPorRevisar} ${a.lotesPorRevisar === 1 ? 'lote no cuadra' : 'lotes no cuadran'} con el parte del encargado`,
      ruta: 'conciliacion',
    })
  if (a.lotesSinParte)
    lista.push({
      texto: `${a.lotesSinParte} ${a.lotesSinParte === 1 ? 'lote sin' : 'lotes sin'} parte diario`,
      ruta: 'conciliacion',
    })
  if (a.trabajadoresSinHoras)
    lista.push({
      texto: `${a.trabajadoresSinHoras} ${a.trabajadoresSinHoras === 1 ? 'trabajador' : 'trabajadores'} con jabas pero sin horas`,
      ruta: 'preplanilla',
    })
  return lista
})
</script>

<template>
  <div class="pagina">
    <header class="pagina-cabecera">
      <div>
        <h1>Tablero del día</h1>
        <p>
          Cosecha registrada por escaneo, conciliada con el parte de cada encargado. Datos
          sintéticos de demostración.
        </p>
      </div>
      <div class="filtros">
        <label class="control">
          Día
          <select v-model="fechaElegida" :disabled="!t" @change="cambiarFecha">
            <option v-for="f in [...(t?.fechasDisponibles ?? [])].reverse()" :key="f" :value="f">
              {{ fmtFecha(f) }}
            </option>
          </select>
        </label>
      </div>
    </header>

    <p v-if="error" class="aviso aviso--error" role="alert">
      <CircleAlert aria-hidden="true" />
      <span>{{ error }}</span>
      <PlBoton variante="texto" @click="cargar(fechaElegida)">
        <template #icono><RefreshCw aria-hidden="true" /></template>
        Reintentar
      </PlBoton>
    </p>

    <p v-if="cargando && !t" class="cargando">Cargando el tablero…</p>

    <template v-if="t">
      <dl class="cifras" :aria-busy="cargando">
        <div class="cifra">
          <dt>Jabas</dt>
          <dd>{{ numero(t.totales.jabas) }}</dd>
          <small v-if="variacion !== null">
            {{ porcentaje(variacion) }} frente al promedio de los días anteriores
          </small>
        </div>
        <div class="cifra">
          <dt>Kilos estimados</dt>
          <dd>{{ kg(t.totales.kg) }}</dd>
          <small>Peso promedio por jaba</small>
        </div>
        <div class="cifra">
          <dt>Trabajadores</dt>
          <dd>{{ numero(t.totales.trabajadores) }}</dd>
          <small>
            {{ t.meta.trabajadoresConMeta }} llegaron a la meta de {{ t.meta.jabasPorTrabajador }}
          </small>
        </div>
        <div class="cifra">
          <dt>Monto referencial</dt>
          <dd>{{ soles(t.totales.montoReferencial) }}</dd>
          <small>Sin reglas legales de planilla</small>
        </div>
      </dl>

      <section
        v-if="alertas.length"
        class="aviso aviso--alerta alertas"
        aria-labelledby="alertas-titulo"
      >
        <CircleAlert aria-hidden="true" />
        <div>
          <h2 id="alertas-titulo" class="solo-lector">Para revisar</h2>
          <ul>
            <li v-for="a in alertas" :key="a.texto">
              {{ a.texto }} ·
              <RouterLink :to="{ name: a.ruta }">Revisar</RouterLink>
            </li>
          </ul>
        </div>
      </section>

      <div class="graficos">
        <section class="bloque" aria-labelledby="hora-titulo">
          <div class="bloque-cabecera">
            <h2 id="hora-titulo">Jabas por hora</h2>
            <p>Ritmo de la jornada</p>
          </div>
          <PlBarras titulo="Jabas por hora" :barras="barrasHora" />
        </section>
        <section class="bloque" aria-labelledby="dias-titulo">
          <div class="bloque-cabecera">
            <h2 id="dias-titulo">Jabas por día</h2>
            <p v-if="promedioSemana">
              Promedio de los días anteriores: {{ numero(promedioSemana) }}
            </p>
          </div>
          <PlBarras titulo="Jabas por día" :barras="barrasDias" />
        </section>
      </div>

      <section class="bloque" aria-labelledby="lotes-titulo">
        <div class="bloque-cabecera">
          <h2 id="lotes-titulo">Por lote</h2>
          <p>Escaneado frente al parte del encargado</p>
        </div>
        <div class="tabla-contenedor">
          <table class="tabla tabla--apilable">
            <thead>
              <tr>
                <th scope="col">Lote</th>
                <th scope="col" class="num">Jabas</th>
                <th scope="col" class="num">Kilos</th>
                <th scope="col" class="num">Personas</th>
                <th scope="col" class="num">Parte</th>
                <th scope="col" class="num">Diferencia</th>
                <th scope="col">Conciliación</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="l in t.porLote" :key="l.id">
                <td class="cabeza">
                  <span class="principal">{{ l.nombre }}</span>
                  <span class="secundario">{{ nombreFundo.get(l.fundoId) ?? l.fundoId }}</span>
                </td>
                <td data-etiqueta="Jabas" class="num principal">{{ numero(l.jabas) }}</td>
                <td data-etiqueta="Kilos" class="num">{{ kg(l.kg) }}</td>
                <td data-etiqueta="Personas" class="num">{{ l.trabajadores }}</td>
                <td data-etiqueta="Parte" class="num">
                  {{ l.jabasEstimadas === null ? '—' : numero(l.jabasEstimadas) }}
                </td>
                <td data-etiqueta="Diferencia" class="num">
                  {{ porcentaje(l.diferenciaPorcentaje) }}
                </td>
                <td data-etiqueta="Conciliación">
                  <PlEstado
                    :tipo="l.estado === 'ok' ? 'ok' : l.estado === 'revisar' ? 'rechazo' : 'cola'"
                    :texto="
                      l.estado === 'ok'
                        ? 'Cuadra'
                        : l.estado === 'revisar'
                          ? 'Revisar'
                          : 'Sin parte'
                    "
                  />
                </td>
              </tr>
            </tbody>
          </table>
          <p v-if="t.porLote.length === 0" class="vacio-tabla">
            No hay jabas registradas este día.
          </p>
        </div>
      </section>
    </template>
  </div>
</template>

<style scoped>
.graficos {
  display: grid;
  gap: var(--e-5);
}
.alertas ul {
  margin: 0;
  padding: 0;
  list-style: none;
  display: grid;
  gap: 4px;
}
.alertas a {
  color: inherit;
  font-weight: 800;
}
@media (min-width: 1100px) {
  .graficos {
    grid-template-columns: 1fr 1fr;
  }
}
</style>
