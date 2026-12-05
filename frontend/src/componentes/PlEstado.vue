<script setup lang="ts">
import { computed } from 'vue'
import { Check, CircleSlash, CloudUpload, Copy } from 'lucide-vue-next'

export type TipoEstado = 'ok' | 'repetida' | 'rechazo' | 'cola'

const props = defineProps<{ tipo: TipoEstado; texto?: string }>()

const icono = computed(
  () => ({ ok: Check, repetida: Copy, rechazo: CircleSlash, cola: CloudUpload })[props.tipo],
)
const etiqueta = computed(
  () =>
    props.texto ??
    { ok: 'Registrada', repetida: 'Repetida', rechazo: 'Rechazada', cola: 'En el equipo' }[
      props.tipo
    ],
)
</script>

<template>
  <span class="estado" :class="`estado--${tipo}`">
    <component :is="icono" aria-hidden="true" :stroke-width="2.5" />
    {{ etiqueta }}
  </span>
</template>

<style scoped>
.estado {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 4px 10px 4px 8px;
  border-radius: var(--radio-pildora);
  font-size: var(--t-xs);
  font-weight: 800;
  white-space: nowrap;
}
.estado svg {
  width: 16px;
  height: 16px;
}
.estado--ok {
  background: var(--ok-fondo);
  color: var(--ok);
}
.estado--repetida {
  background: var(--repetida-fondo);
  color: var(--repetida);
}
.estado--rechazo {
  background: var(--rechazo-fondo);
  color: var(--rechazo);
}
.estado--cola {
  background: var(--cola-fondo);
  color: var(--cola);
}
</style>
