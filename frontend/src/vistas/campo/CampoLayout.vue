<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted } from 'vue'
import { RouterLink, RouterView, useRoute, useRouter } from 'vue-router'
import PlTour from '@/componentes/PlTour.vue'
import { useTour } from '@/stores/tour'
import { useJornada } from '@/stores/jornada'
import { pedirEscaneo } from '@/campo/escaneo'
import { ChartColumn, ClipboardList, Clock3, Package, ScanLine } from 'lucide-vue-next'

const pestanas = [
  { nombre: 'marcar', texto: 'Marcar', icono: Package },
  { nombre: 'horas', texto: 'Horas', icono: Clock3 },
  { nombre: 'parte', texto: 'Parte', icono: ClipboardList },
  { nombre: 'resumen', texto: 'Resumen', icono: ChartColumn },
] as const

// La jornada se envía sola: al abrir, cada minuto si queda algo y al volver la señal.
const jornada = useJornada()
let reloj: ReturnType<typeof setInterval> | undefined
// El recorrido se ofrece solo la primera vez (?tour=0 lo evita, p. ej. en capturas).
const tour = useTour()
const ruta = useRoute()
const router = useRouter()

/** Botón central: lleva al marcaje (si no está ahí) y pide escanear. */
async function escanear() {
  if (ruta.name !== 'marcar') {
    await router.push({ name: 'marcar' })
    await nextTick()
  }
  pedirEscaneo()
}

onMounted(() => {
  if (!tour.activo && !tour.visto('campo') && ruta.query.tour !== '0') tour.iniciar('campo')
  jornada.revisarDia()
  jornada.programarEnvio(1000)
  reloj = setInterval(() => {
    jornada.revisarDia()
    if (jornada.pendientes) void jornada.sincronizar()
  }, 60_000)
})
onBeforeUnmount(() => clearInterval(reloj))
</script>

<template>
  <div class="campo">
    <div class="contenido">
      <RouterView />
    </div>
    <PlTour />
    <nav class="barra" aria-label="Secciones de campo">
      <RouterLink
        v-for="p in pestanas"
        :key="p.nombre"
        :to="{ name: p.nombre }"
        class="pestana"
        active-class="pestana--activa"
      >
        <component :is="p.icono" aria-hidden="true" :stroke-width="2" />
        <span>{{ p.texto }}</span>
      </RouterLink>
      <button type="button" class="escanear" aria-label="Escanear" @click="escanear">
        <ScanLine aria-hidden="true" :stroke-width="2.25" />
      </button>
    </nav>
  </div>
</template>

<style scoped>
.campo {
  min-height: 100dvh;
  display: flex;
  flex-direction: column;
}
.contenido {
  flex: 1;
  width: 100%;
  max-width: 34rem;
  margin: 0 auto;
  padding: var(--e-4) var(--e-4) calc(100px + env(safe-area-inset-bottom));
}
.barra {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 2;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr)) 84px repeat(2, minmax(0, 1fr));
  align-items: center;
  height: calc(68px + env(safe-area-inset-bottom));
  padding: 0 var(--e-2) env(safe-area-inset-bottom);
  background: var(--superficie);
  box-shadow: var(--sombra);
}
.pestana {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 3px;
  min-width: 0;
  height: 56px;
  border-radius: var(--radio-m);
  color: var(--texto-2);
  font-size: var(--t-xs);
  font-weight: 700;
  text-decoration: none;
  transition: color var(--paso) ease-out;
}
/* Las dos últimas pestañas quedan a la derecha del botón central. */
.pestana:nth-child(3) {
  grid-column: 4;
}
.pestana svg {
  width: 24px;
  height: 24px;
}
.pestana--activa {
  color: var(--accion);
}
/* El escaneo es el centro de la app: botón redondo, elevado sobre la barra. */
.escanear {
  grid-column: 3;
  grid-row: 1;
  justify-self: center;
  display: grid;
  place-items: center;
  width: 68px;
  height: 68px;
  margin-top: -34px;
  border: 5px solid var(--fondo);
  border-radius: var(--radio-pildora);
  background: var(--accion);
  color: var(--texto-inverso);
  box-shadow: var(--sombra);
  cursor: pointer;
  transition: background-color var(--paso) ease-out;
}
.escanear:hover {
  background: var(--accion-presion);
}
.escanear:active {
  transform: scale(0.96);
}
.escanear svg {
  width: 30px;
  height: 30px;
}
</style>
