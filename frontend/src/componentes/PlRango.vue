<script setup lang="ts">
import { fecha as fmtFecha } from '@/utilidades/formato'

defineProps<{ fechas: string[] }>()
const desde = defineModel<string>('desde', { required: true })
const hasta = defineModel<string>('hasta', { required: true })
defineEmits<{ cambio: [] }>()
</script>

<template>
  <label class="control">
    Desde
    <select v-model="desde" @change="$emit('cambio')">
      <option v-for="f in fechas" :key="f" :value="f">{{ fmtFecha(f) }}</option>
    </select>
  </label>
  <label class="control">
    Hasta
    <select v-model="hasta" @change="$emit('cambio')">
      <option v-for="f in fechas" :key="f" :value="f" :disabled="f < desde">
        {{ fmtFecha(f) }}
      </option>
    </select>
  </label>
</template>
