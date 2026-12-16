<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { RouterLink, RouterView, useRoute, useRouter } from 'vue-router'
import { Compass, Ellipsis, LogOut, ScanLine } from 'lucide-vue-next'
import PlMarca from '@/componentes/PlMarca.vue'
import PlTour from '@/componentes/PlTour.vue'
import '@/estilos/panel.css'
import { useSesion } from '@/stores/sesion'
import { useTour } from '@/stores/tour'
import { secciones } from './navegacion'

const sesion = useSesion()
const router = useRouter()
const ruta = useRoute()

const principales = secciones.filter((s) => s.principal)
const iniciales = computed(() => {
  const palabras = (sesion.usuario?.nombre ?? '').trim().split(/\s+/).filter(Boolean)
  const texto =
    palabras.length > 1 ? palabras.map((p) => p[0]).join('') : (palabras[0] ?? '').slice(0, 2)
  return texto.slice(0, 2).toUpperCase()
})
const enMas = computed(() => secciones.some((s) => !s.principal && s.nombre === ruta.name))

// El recorrido se ofrece solo la primera vez (?tour=0 lo evita, p. ej. en capturas).
const tour = useTour()
onMounted(() => {
  if (!tour.activo && !tour.visto('admin') && ruta.query.tour !== '0') tour.iniciar('admin')
})

function salir() {
  tour.terminar()
  sesion.salir()
  router.replace({ name: 'ingreso' })
}
</script>

<template>
  <div class="admin">
    <aside class="riel" aria-label="Panel de administración">
      <RouterLink :to="{ name: 'tablero' }" class="riel-marca" aria-label="PickLog, ir al tablero">
        <PlMarca :alto="34" />
      </RouterLink>
      <nav class="riel-nav" aria-label="Secciones">
        <RouterLink
          v-for="s in secciones"
          :key="s.nombre"
          :to="{ name: s.nombre }"
          class="riel-item"
          active-class="riel-item--activo"
        >
          <component :is="s.icono" aria-hidden="true" :stroke-width="2" />
          {{ s.texto }}
        </RouterLink>
      </nav>
      <div class="riel-pie">
        <button type="button" class="riel-item riel-boton" @click="tour.iniciar('admin')">
          <Compass aria-hidden="true" :stroke-width="2" />
          Ver recorrido
        </button>
        <RouterLink :to="{ name: 'marcar' }" class="riel-item">
          <ScanLine aria-hidden="true" :stroke-width="2" />
          Abrir interfaz de campo
        </RouterLink>
        <div class="usuario">
          <span class="iniciales" aria-hidden="true">{{ iniciales }}</span>
          <span class="usuario-texto">
            <strong>{{ sesion.usuario?.nombre }}</strong>
            <span class="mono">{{ sesion.usuario?.usuario }}</span>
          </span>
          <button type="button" class="icono-boton" aria-label="Salir" @click="salir">
            <LogOut aria-hidden="true" :stroke-width="2" />
          </button>
        </div>
      </div>
    </aside>

    <header class="cabecera-movil">
      <PlMarca :alto="30" />
      <button type="button" class="icono-boton" aria-label="Salir" @click="salir">
        <LogOut aria-hidden="true" :stroke-width="2" />
      </button>
    </header>

    <main class="principal">
      <RouterView />
    </main>

    <PlTour />

    <nav class="barra" aria-label="Secciones">
      <RouterLink
        v-for="s in principales"
        :key="s.nombre"
        :to="{ name: s.nombre }"
        :aria-label="s.texto"
        class="pestana"
        active-class="pestana--activa"
      >
        <component :is="s.icono" aria-hidden="true" :stroke-width="2.25" />
        <span>{{ s.corta }}</span>
      </RouterLink>
      <RouterLink
        :to="{ name: 'mas' }"
        class="pestana"
        :class="{ 'pestana--activa': enMas || ruta.name === 'mas' }"
      >
        <Ellipsis aria-hidden="true" :stroke-width="2.25" />
        <span>Más</span>
      </RouterLink>
    </nav>
  </div>
</template>

<style scoped>
.admin {
  min-height: 100dvh;
}
.riel {
  display: none;
}
.cabecera-movil {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: var(--e-3) var(--e-4);
}
.principal {
  padding: 0 var(--e-4) calc(100px + env(safe-area-inset-bottom));
}
.icono-boton {
  display: grid;
  place-items: center;
  width: var(--toque-min);
  height: var(--toque-min);
  border: 0;
  border-radius: 50%;
  background: transparent;
  color: var(--texto-2);
  cursor: pointer;
}
.icono-boton:hover {
  background: var(--fondo-hundido);
  color: var(--texto);
}
.icono-boton svg {
  width: 22px;
  height: 22px;
}
.barra {
  position: fixed;
  left: var(--e-3);
  right: var(--e-3);
  bottom: calc(var(--e-3) + env(safe-area-inset-bottom));
  height: 68px;
  display: grid;
  grid-template-columns: repeat(5, 1fr);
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
  min-width: 0;
  border-radius: var(--radio-pildora);
  color: var(--texto-2);
  font-size: 0.75rem;
  font-weight: 800;
  text-decoration: none;
}
.pestana span {
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.pestana svg {
  width: 22px;
  height: 22px;
}
.pestana--activa {
  background: var(--accion);
  color: var(--texto-inverso);
}

@media (min-width: 960px) {
  .admin {
    display: grid;
    grid-template-columns: 288px 1fr;
  }
  .cabecera-movil,
  .barra {
    display: none;
  }
  .riel {
    position: sticky;
    top: 0;
    height: 100dvh;
    display: flex;
    flex-direction: column;
    gap: var(--e-6);
    padding: var(--e-6) var(--e-4);
    background: var(--fondo-hundido);
    border-right: 1px solid var(--borde);
  }
  .riel-marca {
    padding: 0 var(--e-2);
  }
  .riel-nav {
    display: grid;
    gap: 2px;
  }
  .riel-item {
    display: flex;
    align-items: center;
    gap: var(--e-3);
    min-height: 44px;
    padding: 0 var(--e-3);
    border-radius: var(--radio-m);
    color: var(--texto);
    font-size: var(--t-s);
    font-weight: 700;
    text-decoration: none;
  }
  .riel-item svg {
    width: 20px;
    height: 20px;
    flex: none;
  }
  .riel-item:hover {
    color: var(--texto);
    background: var(--fondo);
  }
  .riel-item--activo,
  .riel-item--activo:hover {
    background: var(--superficie);
    color: var(--accion);
    box-shadow: inset 0 0 0 1px var(--borde);
  }
  .riel-pie {
    margin-top: auto;
    display: grid;
    gap: var(--e-3);
  }
  .usuario {
    min-width: 0;
    display: flex;
    align-items: center;
    gap: var(--e-3);
    padding: var(--e-3);
    background: var(--superficie);
    border: 1px solid var(--borde);
    border-radius: var(--radio-m);
  }
  .iniciales {
    display: grid;
    place-items: center;
    width: 40px;
    height: 40px;
    flex: none;
    border-radius: 50%;
    background: var(--fondo-hundido);
    color: var(--texto);
    font-weight: 800;
    font-size: var(--t-s);
  }
  .usuario-texto {
    display: grid;
    flex: 1;
    min-width: 0;
    font-size: var(--t-s);
  }
  .usuario-texto strong,
  .usuario-texto .mono {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .usuario-texto .mono {
    font-size: var(--t-xs);
    color: var(--texto-2);
  }
  .principal {
    padding: var(--e-8) var(--e-8) var(--e-10);
  }
}

.riel-boton {
  width: 100%;
  border: 0;
  background: none;
  font: inherit;
  text-align: left;
  cursor: pointer;
}
</style>
