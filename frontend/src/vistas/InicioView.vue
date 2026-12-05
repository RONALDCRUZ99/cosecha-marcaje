<script setup lang="ts">
import { formatearSoles } from '@compartido/dinero'

const ejemplo = formatearSoles(12550)
</script>

<template>
  <main class="inicio">
    <h1>Cosecha — marcaje por jabas</h1>
    <p>Demo en construcción (Fase 0). Ejemplo de monto: {{ ejemplo }}</p>
  </main>
</template>

<style scoped>
.inicio {
  max-width: 40rem;
  margin: 0 auto;
  padding: 2rem 1rem;
}

h1 {
  color: var(--color-primario);
  font-size: 1.6rem;
}

p {
  color: var(--color-suave);
}
</style>
