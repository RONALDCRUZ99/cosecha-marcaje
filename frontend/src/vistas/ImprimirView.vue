<script setup lang="ts">
/**
 * Fotochecks y etiquetas de jaba DE PRUEBA para imprimir y probar el marcaje con un escáner
 * o con la cámara. Datos sintéticos: los fotochecks llevan el identificador de la planilla
 * de ejemplo y las etiquetas, SKU en el formato configurado (`J-` + 6 dígitos). Cada SKU se
 * imprime dos veces: una etiqueta por cada lado de la jaba.
 */
import { computed, onMounted, ref } from 'vue'
import { RouterLink } from 'vue-router'
import { ArrowLeft, Printer } from 'lucide-vue-next'
import type { Trabajador } from '@compartido/tipos'
import PlBoton from '@/componentes/PlBoton.vue'
import PlCodigoQr from '@/componentes/PlCodigoQr.vue'
import PlMarca from '@/componentes/PlMarca.vue'
import { api, ErrorApi } from '@/api/cliente'
import { useSesion } from '@/stores/sesion'
import { nombreLegible } from '@/utilidades/nombres'

const sesion = useSesion()
const tipo = ref<'fotochecks' | 'etiquetas'>('fotochecks')
const trabajadores = ref<Trabajador[]>([])
const error = ref('')
const soloActivos = ref(true)
const desde = ref(600001)
const cantidad = ref(12)

onMounted(async () => {
  try {
    trabajadores.value = await api<Trabajador[]>('/api/trabajadores', { token: sesion.token })
  } catch (e) {
    error.value = e instanceof ErrorApi ? e.message : 'No se pudo cargar la planilla.'
  }
})

const fotochecks = computed(() =>
  trabajadores.value.filter((t) => !soloActivos.value || t.estado === 'activo'),
)

const etiquetas = computed(() => {
  const n = Math.min(Math.max(Math.trunc(cantidad.value) || 0, 1), 60)
  const inicio = Math.min(Math.max(Math.trunc(desde.value) || 0, 0), 999999 - n)
  return Array.from({ length: n }, (_, i) => `J-${String(inicio + i).padStart(6, '0')}`).flatMap(
    (sku) => [
      { sku, lado: 'A' },
      { sku, lado: 'B' },
    ],
  )
})

const volver = computed(() =>
  sesion.usuario?.rol === 'admin' ? '/admin/trabajadores' : '/campo/resumen',
)

const imprimir = () => window.print()
</script>

<template>
  <div class="imprimir">
    <header class="herramientas">
      <div class="titulo">
        <RouterLink :to="volver" class="volver" aria-label="Volver">
          <ArrowLeft aria-hidden="true" />
        </RouterLink>
        <div>
          <h1>Fotochecks y etiquetas de prueba</h1>
          <p>
            Para probar el marcaje con un escáner o la cámara. Datos sintéticos de demostración.
          </p>
        </div>
      </div>

      <div class="opciones">
        <div class="vistas" role="group" aria-label="Qué imprimir">
          <button type="button" :aria-pressed="tipo === 'fotochecks'" @click="tipo = 'fotochecks'">
            Fotochecks
          </button>
          <button type="button" :aria-pressed="tipo === 'etiquetas'" @click="tipo = 'etiquetas'">
            Etiquetas de jaba
          </button>
        </div>
        <label v-if="tipo === 'fotochecks'" class="marcar">
          <input v-model="soloActivos" type="checkbox" />
          Solo activos
        </label>
        <template v-else>
          <label class="control-chico">
            Desde J-
            <input v-model.number="desde" type="number" min="0" max="999999" class="mono" />
          </label>
          <label class="control-chico">
            Jabas
            <input v-model.number="cantidad" type="number" min="1" max="60" />
          </label>
        </template>
        <PlBoton @click="imprimir">
          <template #icono><Printer aria-hidden="true" /></template>
          Imprimir
        </PlBoton>
      </div>
      <p v-if="tipo === 'etiquetas'" class="nota">
        Cada jaba lleva su SKU en ambos lados: se imprimen dos etiquetas por SKU (A y B). Leer las
        dos no suma dos jabas.
      </p>
      <p v-if="error" class="nota error" role="alert">{{ error }}</p>
    </header>

    <section v-if="tipo === 'fotochecks'" class="hoja fotochecks" aria-label="Fotochecks">
      <article v-for="t in fotochecks" :key="t.id" class="fotocheck">
        <div class="fotocheck-datos">
          <PlMarca :alto="26" />
          <p class="nombre">{{ nombreLegible(t.nombre) }}</p>
          <p class="mono documento">{{ t.identificador }}</p>
          <p class="pie">
            <span class="mono">{{ t.id }}</span>
            <span v-if="t.estado !== 'activo'" class="inactivo">{{ t.estado }}</span>
          </p>
          <p class="demo">Demostración · datos sintéticos</p>
        </div>
        <PlCodigoQr :valor="t.identificador" class="codigo" />
      </article>
    </section>

    <section v-else class="hoja etiquetas" aria-label="Etiquetas de jaba">
      <article v-for="e in etiquetas" :key="`${e.sku}-${e.lado}`" class="etiqueta">
        <PlCodigoQr :valor="e.sku" />
        <p class="mono sku">{{ e.sku }}</p>
        <p class="lado">Lado {{ e.lado }} · demo</p>
      </article>
    </section>
  </div>
</template>

<style scoped>
.imprimir {
  max-width: 60rem;
  margin: 0 auto;
  padding: var(--e-4);
}

.herramientas {
  display: grid;
  gap: var(--e-3);
  margin-bottom: var(--e-5);
}

.titulo {
  display: flex;
  align-items: flex-start;
  gap: var(--e-3);
}

.titulo h1 {
  font-size: var(--t-l);
  font-weight: 800;
}

.titulo p,
.nota {
  color: var(--texto-2);
  font-size: var(--t-s);
  font-weight: 600;
}

.error {
  color: var(--rechazo);
}

.volver {
  display: grid;
  flex: none;
  place-items: center;
  width: var(--toque-min);
  height: var(--toque-min);
  border: 1px solid var(--borde-campo);
  border-radius: var(--radio-pildora);
  background: var(--superficie);
  color: var(--texto);
}

.volver svg {
  width: 22px;
  height: 22px;
}

.opciones {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  gap: var(--e-3);
}

.vistas {
  display: inline-flex;
  padding: 3px;
  border-radius: var(--radio-pildora);
  background: var(--fondo-hundido);
}

.vistas button {
  min-height: var(--toque-min);
  padding: 0 var(--e-4);
  border: 0;
  border-radius: var(--radio-pildora);
  background: transparent;
  color: var(--texto);
  font: inherit;
  font-weight: 700;
  cursor: pointer;
}

.vistas button[aria-pressed='true'] {
  background: var(--superficie);
  box-shadow: 0 0 0 1px var(--borde-campo);
}

.marcar {
  display: flex;
  align-items: center;
  gap: var(--e-2);
  min-height: var(--toque-min);
  font-weight: 700;
}

.marcar input {
  width: 22px;
  height: 22px;
  accent-color: var(--accion);
}

.control-chico {
  display: grid;
  gap: 2px;
  color: var(--texto-2);
  font-size: var(--t-xs);
  font-weight: 800;
}

.control-chico input {
  width: 8rem;
  height: var(--toque-min);
  padding: 0 var(--e-3);
  border: 1px solid var(--borde-campo);
  border-radius: var(--radio-m);
  background: var(--superficie);
  color: var(--texto);
  font-size: var(--t-m);
}

.vistas button:focus-visible,
.volver:focus-visible,
.control-chico input:focus-visible {
  outline: 3px solid var(--accion);
  outline-offset: 2px;
}

/* ── Hojas ─────────────────────────────────────────────────────────────── */
.hoja {
  display: grid;
  gap: 4mm;
}

.fotochecks {
  /* Ancho fijo: credencial CR80 (86 × 54 mm) para el portacredencial. */
  grid-template-columns: repeat(auto-fill, 86mm);
}

/* Tamaño de credencial (86 × 54 mm), con borde de corte. */
.fotocheck {
  box-sizing: border-box;
  width: 86mm;
  display: grid;
  grid-template-columns: 1fr 30mm;
  gap: 3mm;
  align-items: center;
  height: 54mm;
  padding: 4mm;
  border: 1px dashed var(--borde-campo);
  border-radius: 3mm;
  background: #fff;
  color: #000;
  break-inside: avoid;
}

.fotocheck-datos {
  display: grid;
  align-content: space-between;
  height: 100%;
}

.nombre {
  font-size: 11pt;
  font-weight: 800;
  line-height: 1.15;
}

.documento {
  font-size: 14pt;
  font-weight: 700;
  letter-spacing: 0.04em;
}

.pie {
  display: flex;
  gap: 2mm;
  font-size: 8pt;
}

.inactivo {
  font-weight: 800;
  text-transform: uppercase;
}

.demo {
  font-size: 7pt;
}

.etiquetas {
  grid-template-columns: repeat(auto-fill, minmax(42mm, 1fr));
}

.etiqueta {
  display: grid;
  justify-items: center;
  gap: 1mm;
  padding: 3mm;
  border: 1px dashed var(--borde-campo);
  border-radius: 2mm;
  background: #fff;
  color: #000;
  break-inside: avoid;
}

.etiqueta :deep(.qr) {
  width: 30mm;
}

.sku {
  font-size: 12pt;
  font-weight: 700;
}

.lado {
  font-size: 7pt;
}

@media print {
  .herramientas {
    display: none;
  }

  .imprimir {
    max-width: none;
    padding: 0;
  }

  @page {
    size: A4;
    margin: 10mm;
  }
}
</style>
