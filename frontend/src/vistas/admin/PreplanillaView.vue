<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { RouterLink } from 'vue-router'
import {
  CircleAlert,
  CircleCheck,
  FileDown,
  FileSpreadsheet,
  FileText,
  Info,
  Send,
} from 'lucide-vue-next'
import type { FilaPreplanilla } from '@compartido/preplanilla'
import PlBoton from '@/componentes/PlBoton.vue'
import PlRango from '@/componentes/PlRango.vue'
import { panel, type Catalogos } from '@/api/admin'
import { ErrorApi } from '@/api/cliente'
import { useCarga } from '@/composables/useCarga'
import { useRango } from '@/composables/useRango'
import { exportarCsv, exportarExcel, exportarPdf, type Exportable } from '@/utilidades/exportar'
import { fecha as fmtFecha, horas, kg, numero, soles } from '@/utilidades/formato'
import { nombreLegible } from '@/utilidades/nombres'

const { fechas, desde, hasta, valido, iniciar } = useRango()
const { datos: pre, cargando, error, cargar } = useCarga(panel.preplanilla)
const catalogos = ref<Catalogos | null>(null)
const agrupar = ref<'porFundo' | 'porLote' | 'porCentroCosto'>('porLote')
const exportando = ref<'' | 'csv' | 'excel' | 'pdf'>('')
const reporte = ref<{ estado: 'creando' | 'creado' | 'error'; texto: string; id?: string } | null>(
  null,
)

async function actualizar() {
  reporte.value = null
  if (valido.value) await cargar(desde.value, hasta.value)
}

onMounted(async () => {
  await iniciar()
  const [, c] = await Promise.all([actualizar(), panel.catalogos().catch(() => null)])
  catalogos.value = c
})

const planilla = computed(
  () => new Map((catalogos.value?.tiposPlanilla ?? []).map((t) => [t.id, t.nombre])),
)
const nombres = computed(() => {
  const c = catalogos.value
  return new Map<string, string>([
    ...(c?.fundos ?? []).map((f) => [f.id, f.nombre] as [string, string]),
    ...(c?.lotes ?? []).map((l) => [l.id, l.nombre] as [string, string]),
    ...(c?.centrosCosto ?? []).map(
      (cc) => [cc.id, `${cc.codigo} · ${cc.nombre}`] as [string, string],
    ),
  ])
})
const pago = (t: string) => t.charAt(0).toUpperCase() + t.slice(1)
const periodo = computed(() =>
  desde.value === hasta.value
    ? fmtFecha(desde.value)
    : `${fmtFecha(desde.value)} al ${fmtFecha(hasta.value)}`,
)
const sinHoras = computed(() => (pre.value?.filas ?? []).filter((f) => f.diasSinHoras > 0).length)

function exportable(): Exportable<FilaPreplanilla> {
  const p = pre.value!
  return {
    nombre: `pre-planilla-${desde.value}-${hasta.value}`,
    titulo: 'Pre-planilla de cosecha (referencial)',
    subtitulo: `${periodo.value} · Monto bruto referencial: no aplica beneficios, descuentos ni regímenes de planilla. Datos sintéticos de demostración.`,
    columnas: [
      { titulo: 'Trabajador', valor: (f) => nombreLegible(f.nombre) },
      { titulo: 'Identificador', valor: (f) => f.identificador },
      {
        titulo: 'Planilla',
        valor: (f) => planilla.value.get(f.tipoPlanillaId) ?? f.tipoPlanillaId,
      },
      { titulo: 'Pago', valor: (f) => pago(f.tipoPago) },
      { titulo: 'Días', valor: (f) => f.dias, numero: true },
      { titulo: 'Jabas', valor: (f) => f.jabas, numero: true },
      { titulo: 'Kilos', valor: (f) => f.kg, numero: true },
      { titulo: 'Horas', valor: (f) => Math.round((f.minutos / 60) * 100) / 100, numero: true },
      { titulo: 'Monto (S/)', valor: (f) => f.monto / 100, numero: true },
    ],
    filas: p.filas,
    totales: ['Total', '', '', '', '', p.totalJabas, p.totalKg, '', p.totalMonto / 100],
  }
}

async function exportar(tipo: 'csv' | 'excel' | 'pdf') {
  if (!pre.value) return
  exportando.value = tipo
  try {
    if (tipo === 'csv') exportarCsv(exportable())
    else if (tipo === 'excel') await exportarExcel(exportable())
    else await exportarPdf(exportable())
  } finally {
    exportando.value = ''
  }
}

async function crearReporte() {
  reporte.value = { estado: 'creando', texto: '' }
  try {
    const r = await panel.crearReporte(desde.value, hasta.value)
    reporte.value = {
      estado: 'creado',
      id: r.id,
      texto: `Reporte ${r.id} creado para ${periodo.value}. Ya se puede enviar al ERP.`,
    }
  } catch (e) {
    reporte.value = {
      estado: 'error',
      texto: e instanceof ErrorApi ? e.message : 'No se pudo crear el reporte.',
    }
  }
}
</script>

<template>
  <div class="pagina">
    <header class="pagina-cabecera">
      <div>
        <h1>Pre-planilla</h1>
        <p>Monto bruto referencial por trabajador, a partir de las jabas y horas registradas.</p>
      </div>
      <div class="filtros">
        <PlRango
          v-model:desde="desde"
          v-model:hasta="hasta"
          :fechas="fechas"
          @cambio="actualizar"
        />
      </div>
    </header>

    <p class="aviso aviso--info">
      <Info aria-hidden="true" />
      <span>
        Cálculo referencial: no aplica beneficios, descuentos ni regímenes de planilla. Datos
        sintéticos de demostración.
      </span>
    </p>

    <p v-if="error" class="aviso aviso--error" role="alert">
      <CircleAlert aria-hidden="true" /><span>{{ error }}</span>
    </p>

    <template v-if="pre">
      <dl class="cifras" :aria-busy="cargando">
        <div class="cifra">
          <dt>Trabajadores</dt>
          <dd>{{ numero(pre.filas.length) }}</dd>
          <small v-if="sinHoras">{{ sinHoras }} con jabas pero sin horas</small>
        </div>
        <div class="cifra">
          <dt>Jabas</dt>
          <dd>{{ numero(pre.totalJabas) }}</dd>
        </div>
        <div class="cifra">
          <dt>Kilos estimados</dt>
          <dd>{{ kg(pre.totalKg) }}</dd>
        </div>
        <div class="cifra">
          <dt>Monto referencial</dt>
          <dd>{{ soles(pre.totalMonto) }}</dd>
        </div>
      </dl>

      <section class="bloque acciones" aria-labelledby="acciones-titulo">
        <div class="bloque-cabecera">
          <h2 id="acciones-titulo">Enviar a reporte</h2>
          <p>Guarda una foto de este período con sus tarifas; luego se envía al ERP.</p>
        </div>
        <div class="acciones-fila">
          <PlBoton
            :cargando="reporte?.estado === 'creando'"
            :desactivado="pre.filas.length === 0"
            @click="crearReporte"
          >
            <template #icono><Send aria-hidden="true" /></template>
            Crear reporte de {{ periodo }}
          </PlBoton>
          <div class="exportar" role="group" aria-label="Exportar la pre-planilla">
            <PlBoton
              variante="secundario"
              :cargando="exportando === 'csv'"
              @click="exportar('csv')"
            >
              <template #icono><FileDown aria-hidden="true" /></template>
              CSV
            </PlBoton>
            <PlBoton
              variante="secundario"
              :cargando="exportando === 'excel'"
              @click="exportar('excel')"
            >
              <template #icono><FileSpreadsheet aria-hidden="true" /></template>
              Excel
            </PlBoton>
            <PlBoton
              variante="secundario"
              :cargando="exportando === 'pdf'"
              @click="exportar('pdf')"
            >
              <template #icono><FileText aria-hidden="true" /></template>
              PDF
            </PlBoton>
          </div>
        </div>
        <p
          v-if="reporte && reporte.estado !== 'creando'"
          class="aviso"
          :class="reporte.estado === 'creado' ? 'aviso--ok' : 'aviso--error'"
          role="status"
        >
          <component
            :is="reporte.estado === 'creado' ? CircleCheck : CircleAlert"
            aria-hidden="true"
          />
          <span>
            {{ reporte.texto }}
            <RouterLink v-if="reporte.estado === 'creado'" :to="{ name: 'envios' }"
              >Ir a envíos al ERP</RouterLink
            >
          </span>
        </p>
      </section>

      <section class="bloque" aria-labelledby="trabajadores-titulo">
        <div class="bloque-cabecera">
          <h2 id="trabajadores-titulo">Por trabajador</h2>
          <p>{{ periodo }}</p>
        </div>
        <ul class="lista-compacta solo-celular">
          <li v-for="f in pre.filas" :key="`c-${f.trabajadorId}`">
            <div class="linea">
              <span class="titulo">{{ nombreLegible(f.nombre) }}</span>
              <span class="cifra-fila">{{ soles(f.monto) }}</span>
            </div>
            <span class="detalle">
              {{ numero(f.jabas) }} jabas · {{ kg(f.kg) }} · {{ horas(f.minutos) }} · {{ f.dias }}
              {{ f.dias === 1 ? 'día' : 'días' }}
              <span v-if="f.diasSinHoras" class="falta"> · faltan horas</span>
            </span>
            <span class="detalle">
              {{ planilla.get(f.tipoPlanillaId) ?? f.tipoPlanillaId }} · {{ pago(f.tipoPago) }} ·
              <span class="mono">{{ f.identificador }}</span>
            </span>
          </li>
          <li v-if="pre.filas.length" class="total">
            <div class="linea">
              <span class="titulo">Total</span>
              <span class="cifra-fila">{{ soles(pre.totalMonto) }}</span>
            </div>
            <span class="detalle">{{ numero(pre.totalJabas) }} jabas · {{ kg(pre.totalKg) }}</span>
          </li>
        </ul>
        <div class="tabla-contenedor">
          <table class="tabla tabla--apilable solo-escritorio">
            <thead>
              <tr>
                <th scope="col">Trabajador</th>
                <th scope="col">Planilla · pago</th>
                <th scope="col" class="num">Días</th>
                <th scope="col" class="num">Jabas</th>
                <th scope="col" class="num">Kilos</th>
                <th scope="col" class="num">Horas</th>
                <th scope="col" class="num">Monto ref.</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="f in pre.filas" :key="f.trabajadorId">
                <td class="cabeza">
                  <span class="principal">{{ nombreLegible(f.nombre) }}</span>
                  <span class="secundario mono">{{ f.identificador }}</span>
                </td>
                <td data-etiqueta="Planilla · pago">
                  {{ planilla.get(f.tipoPlanillaId) ?? f.tipoPlanillaId }}
                  <span class="secundario">{{ pago(f.tipoPago) }}</span>
                </td>
                <td data-etiqueta="Días" class="num">{{ f.dias }}</td>
                <td data-etiqueta="Jabas" class="num">{{ numero(f.jabas) }}</td>
                <td data-etiqueta="Kilos" class="num">{{ kg(f.kg) }}</td>
                <td data-etiqueta="Horas" class="num">
                  {{ horas(f.minutos) }}
                  <span v-if="f.diasSinHoras" class="secundario falta">Faltan horas</span>
                </td>
                <td data-etiqueta="Monto ref." class="num principal">{{ soles(f.monto) }}</td>
              </tr>
            </tbody>
            <tfoot v-if="pre.filas.length">
              <tr>
                <td class="cabeza" colspan="3">Total</td>
                <td data-etiqueta="Jabas" class="num">{{ numero(pre.totalJabas) }}</td>
                <td data-etiqueta="Kilos" class="num">{{ kg(pre.totalKg) }}</td>
                <td data-etiqueta="" />
                <td data-etiqueta="Monto ref." class="num">{{ soles(pre.totalMonto) }}</td>
              </tr>
            </tfoot>
          </table>
          <p v-if="pre.filas.length === 0" class="vacio-tabla">
            No hay jabas ni horas en estas fechas.
          </p>
        </div>
      </section>

      <section class="bloque" aria-labelledby="resumen-titulo">
        <div class="bloque-cabecera">
          <h2 id="resumen-titulo">Resumen</h2>
          <label class="control">
            Agrupar por
            <select v-model="agrupar">
              <option value="porFundo">Fundo</option>
              <option value="porLote">Lote</option>
              <option value="porCentroCosto">Centro de costo</option>
            </select>
          </label>
        </div>
        <div class="tabla-contenedor">
          <table class="tabla tabla--apilable">
            <thead>
              <tr>
                <th scope="col">
                  {{
                    { porFundo: 'Fundo', porLote: 'Lote', porCentroCosto: 'Centro de costo' }[
                      agrupar
                    ]
                  }}
                </th>
                <th scope="col" class="num">Jabas</th>
                <th scope="col" class="num">Kilos</th>
                <th scope="col" class="num">Personas</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="r in pre[agrupar]" :key="r.id">
                <td class="cabeza principal">{{ nombres.get(r.id) ?? r.id }}</td>
                <td data-etiqueta="Jabas" class="num">{{ numero(r.jabas) }}</td>
                <td data-etiqueta="Kilos" class="num">{{ kg(r.kg) }}</td>
                <td data-etiqueta="Personas" class="num">{{ r.trabajadores }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </template>
    <p v-else-if="cargando" class="cargando">Cargando la pre-planilla…</p>
  </div>
</template>

<style scoped>
.acciones {
  padding-bottom: var(--e-4);
}
.acciones-fila {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: var(--e-3);
  padding: 0 var(--e-5);
}
.exportar {
  display: flex;
  flex-wrap: wrap;
  gap: var(--e-2);
}
.acciones .aviso {
  margin: var(--e-3) var(--e-5) 0;
}
.acciones .aviso a {
  color: inherit;
  font-weight: 800;
}
.falta {
  color: var(--repetida);
  font-weight: 800;
}
.total {
  border-top: 1px solid var(--borde-campo);
}
</style>
