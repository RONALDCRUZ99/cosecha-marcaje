<script setup lang="ts">
import { useRoute } from 'vue-router'
import PlEnConstruccion from '@/componentes/PlEnConstruccion.vue'

const ruta = useRoute()
</script>

<template>
  <PlEnConstruccion
    :titulo="ruta.meta.titulo ?? ''"
    :descripcion="ruta.meta.descripcion ?? ''"
    :fase="ruta.meta.fase ?? ''"
  />
</template>
