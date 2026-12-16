<script setup lang="ts">
import { onBeforeUnmount, onMounted } from 'vue'
import { RouterLink, RouterView, useRoute } from 'vue-router'
import PlTour from '@/componentes/PlTour.vue'
import { useTour } from '@/stores/tour'
import { useJornada } from '@/stores/jornada'
import { ClipboardList, Clock3, ScanLine, ChartColumn } from 'lucide-vue-next'

const pestanas = [
  { nombre: 'marcar', texto: 'Marcar', icono: ScanLine },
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
        <component :is="p.icono" aria-hidden="true" :stroke-width="2.25" />
        <span>{{ p.texto }}</span>
      </RouterLink>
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
  padding: var(--e-4) var(--e-4) calc(96px + env(safe-area-inset-bottom));
}
.barra {
  position: fixed;
  left: var(--e-3);
  right: var(--e-3);
  bottom: calc(var(--e-3) + env(safe-area-inset-bottom));
  max-width: 32rem;
  margin: 0 auto;
  height: 68px;
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  padding: 6px;
  background: var(--superficie);
  border: 1px solid var(--borde);
  border-radius: var(--radio-pildora);
  box-shadow: var(--sombra);
}
.pestana {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
  border-radius: var(--radio-pildora);
  color: var(--texto-2);
  font-size: var(--t-xs);
  font-weight: 800;
  text-decoration: none;
  transition: background-color var(--paso) ease-out;
}
.pestana svg {
  width: 24px;
  height: 24px;
}
.pestana--activa {
  background: var(--accion);
  color: var(--texto-inverso);
}
</style>
