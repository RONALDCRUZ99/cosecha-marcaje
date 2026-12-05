<script setup lang="ts">
import { RouterLink } from 'vue-router'
import { ChevronRight, ScanLine } from 'lucide-vue-next'
import { secciones } from './navegacion'

const resto = secciones.filter((s) => !s.principal)
</script>

<template>
  <section aria-labelledby="mas-titulo">
    <h1 id="mas-titulo">Más secciones</h1>
    <ul class="lista">
      <li v-for="s in resto" :key="s.nombre">
        <RouterLink :to="{ name: s.nombre }" class="fila">
          <component :is="s.icono" aria-hidden="true" :stroke-width="2" />
          <span>{{ s.texto }}</span>
          <ChevronRight class="flecha" aria-hidden="true" :stroke-width="2" />
        </RouterLink>
      </li>
      <li>
        <RouterLink :to="{ name: 'marcar' }" class="fila">
          <ScanLine aria-hidden="true" :stroke-width="2" />
          <span>Abrir interfaz de campo</span>
          <ChevronRight class="flecha" aria-hidden="true" :stroke-width="2" />
        </RouterLink>
      </li>
    </ul>
  </section>
</template>

<style scoped>
h1 {
  font-size: var(--t-xl);
  font-weight: 800;
  margin: var(--e-2) 0 var(--e-4);
}
.lista {
  list-style: none;
  margin: 0;
  padding: 0 var(--e-4);
  background: var(--superficie);
  border: 1px solid var(--borde);
  border-radius: var(--radio-l);
}
.lista li + li {
  border-top: 1px solid var(--borde);
}
.fila {
  display: flex;
  align-items: center;
  gap: var(--e-3);
  min-height: var(--toque);
  color: var(--texto);
  font-weight: 700;
  text-decoration: none;
}
.fila svg {
  width: 22px;
  height: 22px;
  color: var(--texto-2);
}
.fila span {
  flex: 1;
}
.flecha {
  width: 20px;
}
</style>
