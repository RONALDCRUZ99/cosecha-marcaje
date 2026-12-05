<script setup lang="ts">
import logotipo from '@/assets/marca/picklog-logotipo.svg'
import isotipo from '@/assets/marca/picklog-isotipo.svg'

withDefaults(defineProps<{ solo?: boolean; alto?: number }>(), { solo: false, alto: 40 })
</script>

<template>
  <img
    :src="solo ? isotipo : logotipo"
    :height="alto"
    :alt="solo ? 'PickLog' : 'PickLog — Registro de cosecha y datos'"
    class="marca"
  />
</template>

<style scoped>
.marca {
  display: block;
  width: auto;
}
</style>
