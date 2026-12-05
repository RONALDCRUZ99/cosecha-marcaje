<script setup lang="ts">
withDefaults(
  defineProps<{
    variante?: 'principal' | 'secundario' | 'texto'
    tamano?: 'campo' | 'normal'
    tipo?: 'button' | 'submit'
    cargando?: boolean
    desactivado?: boolean
    ancho?: boolean
  }>(),
  { variante: 'principal', tamano: 'normal', tipo: 'button', ancho: false },
)
</script>

<template>
  <button
    :type="tipo"
    class="boton"
    :class="[`boton--${variante}`, `boton--${tamano}`, { 'boton--ancho': ancho }]"
    :disabled="desactivado || cargando"
    :aria-busy="cargando || undefined"
  >
    <span v-if="cargando" class="giro" aria-hidden="true" />
    <slot name="icono" />
    <span><slot /></span>
  </button>
</template>

<style scoped>
.boton {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: var(--e-2);
  min-height: var(--toque-min);
  padding: 0 var(--e-5);
  border: 1px solid transparent;
  border-radius: var(--radio-pildora);
  font-weight: 700;
  cursor: pointer;
  transition:
    transform var(--paso) var(--resorte),
    background-color var(--paso) ease-out;
}
.boton--campo {
  min-height: 58px;
  font-size: var(--t-m);
  font-weight: 800;
}
.boton--ancho {
  width: 100%;
}
.boton:active:not(:disabled) {
  transform: scale(0.97);
}
.boton--principal {
  background: var(--accion);
  color: var(--texto-inverso);
}
.boton--principal:hover:not(:disabled) {
  background: var(--accion-presion);
}
.boton--secundario {
  background: var(--superficie);
  border-color: var(--borde-campo);
  color: var(--texto);
}
.boton--secundario:hover:not(:disabled) {
  border-color: var(--texto-2);
}
.boton--texto {
  background: transparent;
  color: var(--accion);
  padding: 0 var(--e-3);
}
.boton--texto:hover:not(:disabled) {
  background: var(--accion-suave);
}
.boton:disabled {
  cursor: not-allowed;
  background: var(--fondo-hundido);
  border-color: var(--fondo-hundido);
  color: var(--texto-2);
}
.boton :deep(svg) {
  width: 22px;
  height: 22px;
  flex: none;
}
.giro {
  width: 18px;
  height: 18px;
  border: 2.5px solid currentColor;
  border-right-color: transparent;
  border-radius: 50%;
  animation: giro 700ms linear infinite;
}
@keyframes giro {
  to {
    transform: rotate(1turn);
  }
}
</style>
