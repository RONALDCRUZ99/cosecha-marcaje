<script setup lang="ts">
/**
 * Mi resumen del día: lo que registró este equipo hoy, qué falta enviar y qué rechazó el
 * servidor (con su motivo). Desde aquí se ajusta el lector del equipo y se imprimen
 * fotochecks y etiquetas de prueba.
 */
import { computed } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import {
  ChevronRight,
  Compass,
  Clock3,
  CircleAlert,
  CircleCheck,
  CloudOff,
  LogOut,
  Printer,
  RefreshCw,
  ScanLine,
} from 'lucide-vue-next'
import { formatearDuracion } from '@compartido/horas'
import PlBoton from '@/componentes/PlBoton.vue'
import PlEstado from '@/componentes/PlEstado.vue'
import { useJornada } from '@/stores/jornada'
import { useSesion } from '@/stores/sesion'
import { useTour } from '@/stores/tour'
import { fecha as fmtFecha, fechaHora } from '@/utilidades/formato'
import { nombreLegible } from '@/utilidades/nombres'
import '@/estilos/campo.css'

const j = useJornada()
const sesion = useSesion()
const router = useRouter()
const tour = useTour()

const MOTIVOS: Record<string, string> = {
  'sku-ya-registrado': 'Esa etiqueta ya estaba registrada en el servidor',
  'trabajador-no-encontrado': 'El trabajador ya no está en la planilla',
  'trabajador-no-activo': 'El trabajador no está activo',
  'id-de-jaba-reutilizado': 'Registro duplicado',
}

const porTrabajador = computed(() => {
  const mapa = new Map<string, number>()
  for (const x of j.jabasHoy) mapa.set(x.trabajadorId, (mapa.get(x.trabajadorId) ?? 0) + 1)
  return [...mapa.entries()]
    .map(([id, jabas]) => ({
      id,
      jabas,
      nombre: nombreLegible(j.porId.get(id)?.nombre ?? id),
      minutos: j.jornada.horas.find((h) => h.trabajadorId === id && h.fecha === j.jornada.fecha)
        ?.minutos,
    }))
    .sort((a, b) => b.jabas - a.jabas)
})

const lotes = computed(() => new Set(j.jabasHoy.map((x) => x.loteId)).size)
const rechazadas = computed(() => j.jornada.jabas.filter((x) => x.envio.estado === 'rechazada'))
const ultimo = computed(() => j.jornada.ultimoEnvio)

function salir() {
  sesion.salir()
  void router.push({ name: 'ingreso' })
}
</script>

<template>
  <div class="pantalla">
    <header class="pantalla-cabecera">
      <h1>Mi resumen del día</h1>
      <p>{{ fmtFecha(j.jornada.fecha) }} · lo registrado en este equipo.</p>
    </header>

    <dl class="cifras-campo">
      <div>
        <dt>Jabas</dt>
        <dd>{{ j.jabasHoy.length }}</dd>
      </div>
      <div>
        <dt>Trabajadores</dt>
        <dd>{{ porTrabajador.length }}</dd>
      </div>
      <div>
        <dt>Lotes</dt>
        <dd>{{ lotes }}</dd>
      </div>
    </dl>

    <section class="tarjeta-campo envio" aria-labelledby="envio-titulo">
      <h2 id="envio-titulo">Envío al servidor</h2>
      <p v-if="!j.enLinea" class="aviso-campo aviso-campo--info">
        <CloudOff aria-hidden="true" />
        <span>
          Sin señal. {{ j.pendientes }}
          {{ j.pendientes === 1 ? 'registro queda' : 'registros quedan' }} guardados en el equipo y
          se envían solos al volver la señal.
        </span>
      </p>
      <p v-else-if="j.pendientes" class="aviso-campo aviso-campo--info">
        <RefreshCw aria-hidden="true" />
        <span
          >{{ j.pendientes }} {{ j.pendientes === 1 ? 'registro' : 'registros' }} por enviar.</span
        >
      </p>
      <p v-else class="aviso-campo aviso-campo--ok">
        <CircleCheck aria-hidden="true" />
        <span>Todo lo de este equipo está en el servidor.</span>
      </p>
      <p v-if="ultimo" class="nota-campo">
        Último intento: {{ fechaHora(ultimo.fechaHora) }} · {{ ultimo.mensaje }}
      </p>
      <PlBoton
        variante="secundario"
        ancho
        :cargando="j.sincronizando"
        :desactivado="!j.enLinea || !j.pendientes"
        @click="j.sincronizar()"
      >
        <template #icono><RefreshCw aria-hidden="true" /></template>
        Enviar ahora
      </PlBoton>
    </section>

    <section v-if="rechazadas.length" class="tarjeta-campo" aria-labelledby="rechazos-titulo">
      <h2 id="rechazos-titulo">Rechazadas por el servidor</h2>
      <p class="nota-campo">No cuentan. La oficina puede revisarlas en la bitácora.</p>
      <ul class="lista-simple">
        <li v-for="x in rechazadas" :key="x.id">
          <CircleAlert aria-hidden="true" class="icono-rechazo" />
          <span class="mono">{{ x.sku }}</span>
          <span class="nota-campo">
            {{ x.envio.estado === 'rechazada' ? (MOTIVOS[x.envio.motivo] ?? x.envio.motivo) : '' }}
          </span>
        </li>
      </ul>
    </section>

    <section class="tarjeta-campo" aria-labelledby="trabajadores-titulo">
      <h2 id="trabajadores-titulo">Por trabajador</h2>
      <p v-if="!porTrabajador.length" class="nota-campo">Aún no hay jabas hoy.</p>
      <ul v-else class="lista-simple">
        <li v-for="t in porTrabajador" :key="t.id">
          <span class="nombre">{{ t.nombre }}</span>
          <span class="dato">{{ t.jabas }} {{ t.jabas === 1 ? 'jaba' : 'jabas' }}</span>
          <PlEstado v-if="t.minutos === undefined" tipo="cola" texto="Sin horas" :icono="Clock3" />
          <span v-else class="dato">{{ formatearDuracion(t.minutos) }} h</span>
        </li>
      </ul>
    </section>

    <nav class="enlaces" aria-label="Más opciones">
      <RouterLink :to="{ name: 'lector' }">
        <ScanLine aria-hidden="true" />
        <span>Lector de este equipo</span>
        <ChevronRight aria-hidden="true" />
      </RouterLink>
      <RouterLink :to="{ name: 'imprimir' }">
        <Printer aria-hidden="true" />
        <span>Fotochecks y etiquetas de prueba</span>
        <ChevronRight aria-hidden="true" />
      </RouterLink>
      <button type="button" @click="tour.iniciar('campo')">
        <Compass aria-hidden="true" />
        <span>Ver recorrido de la demo</span>
        <ChevronRight aria-hidden="true" />
      </button>
      <button type="button" @click="salir">
        <LogOut aria-hidden="true" />
        <span>Cerrar sesión</span>
      </button>
    </nav>
    <p class="nota-campo centro">
      Equipo <span class="mono">{{ j.dispositivo }}</span> · planilla actualizada
      {{ j.actualizado ? fechaHora(j.actualizado) : 'nunca' }}
    </p>
  </div>
</template>

<style scoped>
.cifras-campo {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  margin: 0;
  overflow: hidden;
  border: 1px solid var(--borde);
  border-radius: var(--radio-l);
  background: var(--superficie);
}

.cifras-campo div {
  padding: var(--e-3) var(--e-4);
}

.cifras-campo div + div {
  border-left: 1px solid var(--borde);
}

.cifras-campo dt {
  color: var(--texto-2);
  font-size: var(--t-xs);
  font-weight: 800;
}

.cifras-campo dd {
  margin: 0;
  font-size: var(--t-xl);
  font-weight: 800;
  font-variant-numeric: tabular-nums;
}

.envio {
  display: grid;
  gap: var(--e-3);
}

.lista-simple {
  margin: var(--e-2) 0 0;
  padding: 0;
  list-style: none;
}

.lista-simple li {
  display: grid;
  grid-template-columns: 1fr auto auto;
  align-items: center;
  gap: var(--e-3);
  min-height: 48px;
  padding: var(--e-2) 0;
  border-bottom: 1px solid var(--borde);
}

.lista-simple li:last-child {
  border-bottom: 0;
}

.lista-simple li:has(.icono-rechazo) {
  grid-template-columns: auto auto 1fr;
}

.icono-rechazo {
  width: 18px;
  height: 18px;
  color: var(--rechazo);
}

.nombre {
  font-weight: 800;
}

.dato {
  font-weight: 800;
  font-variant-numeric: tabular-nums;
  text-align: right;
}

.enlaces {
  overflow: hidden;
  border: 1px solid var(--borde);
  border-radius: var(--radio-l);
  background: var(--superficie);
}

.enlaces a,
.enlaces button {
  display: flex;
  align-items: center;
  gap: var(--e-3);
  width: 100%;
  min-height: var(--toque);
  padding: 0 var(--e-4);
  border: 0;
  border-bottom: 1px solid var(--borde);
  background: none;
  color: var(--texto);
  font: inherit;
  font-weight: 800;
  text-align: left;
  text-decoration: none;
  cursor: pointer;
}

.enlaces button:last-child {
  border-bottom: 0;
}

.enlaces span {
  flex: 1;
}

.enlaces svg {
  width: 22px;
  height: 22px;
  flex: none;
  color: var(--texto-2);
}

.enlaces a:focus-visible,
.enlaces button:focus-visible {
  outline: 3px solid var(--accion);
  outline-offset: -3px;
}

.centro {
  text-align: center;
}
</style>
