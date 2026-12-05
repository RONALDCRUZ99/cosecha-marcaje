<script setup lang="ts">
import { Hammer } from 'lucide-vue-next'

defineProps<{ titulo: string; descripcion: string; fase: string }>()
</script>

<template>
  <section class="vacio" aria-labelledby="vacio-titulo">
    <span class="icono" aria-hidden="true"><Hammer :stroke-width="2" /></span>
    <h1 id="vacio-titulo">{{ titulo }}</h1>
    <p>{{ descripcion }}</p>
    <p class="fase">Se construye en la {{ fase.toLowerCase() }} del plan.</p>
  </section>
</template>

<style scoped>
.vacio {
  max-width: 34rem;
  margin: var(--e-10) auto;
  padding: var(--e-8) var(--e-6);
  background: var(--superficie);
  border: 1px solid var(--borde);
  border-radius: var(--radio-l);
  text-align: center;
}
.icono {
  display: inline-grid;
  place-items: center;
  width: 56px;
  height: 56px;
  border-radius: 50%;
  background: var(--fondo-hundido);
  color: var(--texto-2);
  margin-bottom: var(--e-4);
}
.icono svg {
  width: 26px;
  height: 26px;
}
h1 {
  font-size: var(--t-l);
  font-weight: 800;
  margin-bottom: var(--e-2);
}
p {
  color: var(--texto-2);
}
.fase {
  margin-top: var(--e-4);
  font-size: var(--t-s);
  font-weight: 700;
}
</style>
