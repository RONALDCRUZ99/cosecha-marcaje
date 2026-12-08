<script setup lang="ts">
/**
 * Código QR dibujado como SVG (un solo trazo, nítido al imprimir). Corrección de errores «M»:
 * se lee aunque la etiqueta esté algo sucia o doblada.
 */
import { computed } from 'vue'
import qrcode from 'qrcode-generator'

const props = withDefaults(defineProps<{ valor: string; etiqueta?: string; margen?: number }>(), {
  etiqueta: undefined,
  margen: 2,
})

const qr = computed(() => {
  const codigo = qrcode(0, 'M')
  codigo.addData(props.valor)
  codigo.make()
  const n = codigo.getModuleCount()
  let d = ''
  for (let fila = 0; fila < n; fila++) {
    for (let col = 0; col < n; col++) {
      if (codigo.isDark(fila, col)) d += `M${col + props.margen} ${fila + props.margen}h1v1h-1z`
    }
  }
  return { lado: n + props.margen * 2, d }
})
</script>

<template>
  <svg
    class="qr"
    :viewBox="`0 0 ${qr.lado} ${qr.lado}`"
    role="img"
    :aria-label="etiqueta ?? `Código QR: ${valor}`"
    shape-rendering="crispEdges"
  >
    <rect :width="qr.lado" :height="qr.lado" fill="#fff" />
    <path :d="qr.d" fill="#000" />
  </svg>
</template>

<style scoped>
.qr {
  display: block;
  width: 100%;
  height: auto;
}
</style>
