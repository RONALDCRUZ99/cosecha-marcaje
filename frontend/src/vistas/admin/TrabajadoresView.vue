<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { CircleAlert, Printer, Search } from 'lucide-vue-next'
import type { Trabajador } from '@compartido/tipos'
import PlBoton from '@/componentes/PlBoton.vue'
import PlEstado from '@/componentes/PlEstado.vue'
import { panel, type Catalogos } from '@/api/admin'
import { useCarga } from '@/composables/useCarga'
import { fecha as fmtFecha, numero } from '@/utilidades/formato'
import { nombreLegible } from '@/utilidades/nombres'

const router = useRouter()

const { datos: lista, cargando, error, cargar } = useCarga(panel.trabajadores)
const catalogos = ref<Catalogos | null>(null)
const texto = ref('')
const estado = ref<'' | Trabajador['estado']>('')
const tipoPago = ref<'' | Trabajador['tipoPago']>('')

onMounted(async () => {
  const [, c] = await Promise.all([cargar(), panel.catalogos().catch(() => null)])
  catalogos.value = c
})

const planilla = computed(
  () => new Map((catalogos.value?.tiposPlanilla ?? []).map((t) => [t.id, t.nombre])),
)
const normal = (s: string) =>
  s
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()

const visibles = computed(() => {
  const q = normal(texto.value.trim())
  return (lista.value ?? []).filter(
    (t) =>
      (!q ||
        normal(t.nombre).includes(q) ||
        t.identificador.includes(q) ||
        normal(t.id).includes(q)) &&
      (!estado.value || t.estado === estado.value) &&
      (!tipoPago.value || t.tipoPago === tipoPago.value),
  )
})
const ESTADO = {
  activo: { tipo: 'ok', texto: 'Activo' },
  vacaciones: { tipo: 'repetida', texto: 'Vacaciones' },
  cesado: { tipo: 'cola', texto: 'Cesado' },
} as const
const pago = (t: string) => t.charAt(0).toUpperCase() + t.slice(1)
</script>

<template>
  <div class="pagina">
    <header class="pagina-cabecera">
      <div>
        <h1>Trabajadores</h1>
        <p>Personal de cosecha homologado desde la API de planilla (datos sintéticos).</p>
      </div>
      <PlBoton variante="secundario" @click="router.push({ name: 'imprimir' })">
        <template #icono><Printer aria-hidden="true" /></template>
        Fotochecks de prueba
      </PlBoton>
    </header>

    <div class="filtros">
      <label class="control buscar">
        Buscar
        <span class="buscar-campo">
          <Search aria-hidden="true" />
          <input v-model="texto" type="search" placeholder="Nombre, DNI o código" />
        </span>
      </label>
      <label class="control">
        Estado
        <select v-model="estado">
          <option value="">Todos</option>
          <option value="activo">Activos</option>
          <option value="vacaciones">De vacaciones</option>
          <option value="cesado">Cesados</option>
        </select>
      </label>
      <label class="control">
        Pago
        <select v-model="tipoPago">
          <option value="">Todos</option>
          <option value="destajo">Destajo</option>
          <option value="jornal">Jornal</option>
          <option value="mixto">Mixto</option>
        </select>
      </label>
      <p class="contador" role="status">
        {{ numero(visibles.length) }} de {{ numero(lista?.length ?? 0) }}
      </p>
    </div>

    <p v-if="error" class="aviso aviso--error" role="alert">
      <CircleAlert aria-hidden="true" /><span>{{ error }}</span>
    </p>

    <section class="bloque" aria-label="Lista de trabajadores" :aria-busy="cargando">
      <ul class="lista-compacta solo-celular">
        <li v-for="t in visibles" :key="`c-${t.id}`">
          <div class="linea">
            <span class="titulo">{{ nombreLegible(t.nombre) }}</span>
            <PlEstado :tipo="ESTADO[t.estado].tipo" :texto="ESTADO[t.estado].texto" />
          </div>
          <span class="detalle mono">{{ t.identificador }} · {{ t.id }}</span>
          <span class="detalle">
            {{ planilla.get(t.tipoPlanillaId) ?? t.tipoPlanillaId }} · {{ pago(t.tipoPago)
            }}<template v-if="t.fechaIngreso"> · desde {{ fmtFecha(t.fechaIngreso) }}</template>
          </span>
        </li>
      </ul>
      <div class="tabla-contenedor">
        <table class="tabla tabla--apilable solo-escritorio">
          <thead>
            <tr>
              <th scope="col">Trabajador</th>
              <th scope="col">Estado</th>
              <th scope="col">Planilla</th>
              <th scope="col">Pago</th>
              <th scope="col">Ingreso</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="t in visibles" :key="t.id">
              <td class="cabeza">
                <span class="principal">{{ nombreLegible(t.nombre) }}</span>
                <span class="secundario mono">{{ t.identificador }} · {{ t.id }}</span>
              </td>
              <td data-etiqueta="Estado">
                <PlEstado :tipo="ESTADO[t.estado].tipo" :texto="ESTADO[t.estado].texto" />
              </td>
              <td data-etiqueta="Planilla">
                {{ planilla.get(t.tipoPlanillaId) ?? t.tipoPlanillaId }}
              </td>
              <td data-etiqueta="Pago">{{ pago(t.tipoPago) }}</td>
              <td data-etiqueta="Ingreso">{{ t.fechaIngreso ? fmtFecha(t.fechaIngreso) : '—' }}</td>
            </tr>
          </tbody>
        </table>
        <p v-if="cargando && !lista" class="cargando">Cargando…</p>
        <p v-else-if="lista && visibles.length === 0" class="vacio-tabla">
          Nadie coincide con la búsqueda.
        </p>
      </div>
    </section>
  </div>
</template>

<style scoped>
.buscar {
  flex: 1 1 16rem;
}
.buscar-campo {
  position: relative;
  display: block;
}
.buscar-campo svg {
  position: absolute;
  left: 12px;
  top: 50%;
  width: 18px;
  height: 18px;
  transform: translateY(-50%);
  color: var(--texto-2);
}
.buscar-campo input {
  width: 100%;
  padding-left: 38px;
}
.contador {
  min-height: var(--toque-min);
  display: flex;
  align-items: center;
  color: var(--texto-2);
  font-size: var(--t-s);
  font-weight: 700;
}
</style>
