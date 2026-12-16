<script setup lang="ts">
/**
 * Tarjeta del recorrido guiado. No es un modal: no bloquea la pantalla ni roba el escaneo.
 * Abre la pantalla de cada paso y marca con un anillo la pieza de la que habla.
 */
import { nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { ArrowLeft, ArrowRight, X } from 'lucide-vue-next'
import { useTour } from '@/stores/tour'

const tour = useTour()
const router = useRouter()
const titulo = ref<HTMLElement | null>(null)
let marcado: Element | null = null

function quitarFoco() {
  marcado?.classList.remove('tour-foco')
  marcado = null
}

/** Espera a que la pieza aparezca (la pantalla puede estar cargando datos). */
async function buscar(selector: string, ms = 2500): Promise<Element | null> {
  const fin = performance.now() + ms
  while (performance.now() < fin) {
    const el = document.querySelector(selector)
    if (el) return el
    await new Promise((r) => setTimeout(r, 120))
  }
  return null
}

watch(
  () => (tour.activo ? `${tour.rol}:${tour.indice}` : ''),
  async (clave, anterior) => {
    quitarFoco()
    const paso = tour.paso
    if (!clave || !paso) return
    if (router.currentRoute.value.name !== paso.ruta) await router.push({ name: paso.ruta })
    await nextTick()
    if (!anterior) titulo.value?.focus({ preventScroll: true })
    const el = await buscar(paso.selector)
    if (el && tour.paso === paso) {
      el.classList.add('tour-foco')
      marcado = el
      // Arriba de la pantalla: la tarjeta va abajo y no tapa lo que señala.
      el.scrollIntoView({ block: 'start', behavior: 'smooth' })
    }
  },
  { immediate: true },
)

onBeforeUnmount(quitarFoco)
</script>

<template>
  <section v-if="tour.activo && tour.paso" class="tour" aria-labelledby="tour-titulo">
    <div class="tour-cabecera">
      <p class="tour-cuenta">Recorrido · {{ tour.indice + 1 }} de {{ tour.pasos.length }}</p>
      <button
        type="button"
        class="tour-cerrar"
        aria-label="Salir del recorrido"
        @click="tour.terminar()"
      >
        <X aria-hidden="true" />
      </button>
    </div>
    <h2 id="tour-titulo" ref="titulo" tabindex="-1">{{ tour.paso.titulo }}</h2>
    <p class="tour-texto" aria-live="polite">{{ tour.paso.texto }}</p>
    <div class="tour-acciones">
      <button
        v-if="tour.indice > 0"
        type="button"
        class="tour-boton tour-boton--texto"
        @click="tour.anterior()"
      >
        <ArrowLeft aria-hidden="true" />
        Anterior
      </button>
      <button type="button" class="tour-boton" @click="tour.siguiente()">
        {{ tour.indice < tour.pasos.length - 1 ? 'Siguiente' : 'Terminar' }}
        <ArrowRight v-if="tour.indice < tour.pasos.length - 1" aria-hidden="true" />
      </button>
    </div>
  </section>
</template>

<style scoped>
.tour {
  position: fixed;
  z-index: 50;
  display: grid;
  gap: var(--e-2);
  width: min(24rem, calc(100vw - 2 * var(--e-3)));
  padding: var(--e-4) var(--e-5);
  border: 1px solid var(--borde-campo);
  border-radius: var(--radio-l);
  background: var(--superficie);
  box-shadow: var(--sombra);
  color: var(--texto);
  animation: paso var(--paso) var(--resorte);
}

/* Abajo a la derecha en escritorio; sobre la barra inferior en celular. */
.tour {
  right: var(--e-6);
  bottom: var(--e-6);
}

@media (max-width: 959px) {
  .tour {
    right: var(--e-3);
    bottom: calc(92px + env(safe-area-inset-bottom));
  }
}

.tour-cabecera {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--e-2);
}

.tour-cuenta {
  margin: 0;
  color: var(--texto-2);
  font-size: var(--t-xs);
  font-weight: 800;
}

.tour h2 {
  margin: 0;
  font-size: var(--t-m);
  font-weight: 800;
}

/* Recibe el foco al empezar (para lectores de pantalla); no hace falta dibujarlo. */
.tour h2:focus {
  outline: none;
}

.tour-texto {
  margin: 0;
  font-size: var(--t-s);
  font-weight: 600;
  line-height: 1.45;
}

.tour-acciones {
  display: flex;
  justify-content: flex-end;
  gap: var(--e-2);
  margin-top: var(--e-1);
}

.tour-boton {
  display: inline-flex;
  align-items: center;
  gap: var(--e-2);
  min-height: var(--toque-min);
  padding: 0 var(--e-5);
  border: 0;
  border-radius: var(--radio-pildora);
  background: var(--accion);
  color: var(--texto-inverso);
  font: inherit;
  font-weight: 800;
  cursor: pointer;
}

.tour-boton--texto {
  background: transparent;
  color: var(--accion);
}

.tour-boton svg,
.tour-cerrar svg {
  width: 18px;
  height: 18px;
}

.tour-cerrar {
  display: grid;
  place-items: center;
  width: var(--toque-min);
  height: var(--toque-min);
  border: 0;
  border-radius: var(--radio-pildora);
  background: transparent;
  color: var(--texto-2);
  cursor: pointer;
}

.tour-boton:focus-visible,
.tour-cerrar:focus-visible {
  outline: 3px solid var(--accion);
  outline-offset: 2px;
}

@keyframes paso {
  from {
    translate: 0 6px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .tour {
    animation: none;
  }
}
</style>

<style>
/* Anillo sobre la pieza de la que habla el paso (fuera del componente: se aplica a otro). */
.tour-foco {
  outline: 3px solid var(--accion);
  outline-offset: 4px;
  scroll-margin: 24px;
}
</style>
