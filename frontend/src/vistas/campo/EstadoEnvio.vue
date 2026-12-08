<script setup lang="ts">
/** Dónde está un registro: en el equipo, ya en el servidor o rechazado por el servidor. */
import { computed } from 'vue'
import PlEstado from '@/componentes/PlEstado.vue'
import type { EstadoEnvio } from '@/campo/jornada'

const props = defineProps<{ envio: EstadoEnvio }>()

const vista = computed(() => {
  switch (props.envio.estado) {
    case 'enviada':
      return { tipo: 'ok' as const, texto: 'Enviado' }
    case 'rechazada':
      return { tipo: 'rechazo' as const, texto: 'Rechazado' }
    default:
      return { tipo: 'cola' as const, texto: 'En el equipo' }
  }
})
</script>

<template>
  <PlEstado :tipo="vista.tipo" :texto="vista.texto" />
</template>
