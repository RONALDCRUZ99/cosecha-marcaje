<script setup lang="ts">
import { ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { LayoutDashboard, LogIn, ScanLine } from 'lucide-vue-next'
import PlBoton from '@/componentes/PlBoton.vue'
import PlMarca from '@/componentes/PlMarca.vue'
import { ErrorApi } from '@/api/cliente'
import { useSesion } from '@/stores/sesion'

const sesion = useSesion()
const router = useRouter()
const ruta = useRoute()

const usuario = ref('')
const clave = ref('')
const error = ref('')
const cargando = ref<'formulario' | 'admin.demo' | 'campo.demo' | null>(null)

const CLAVE_DEMO = 'demo2026'

async function entrar(
  nombre: string,
  contrasena: string,
  origen: NonNullable<typeof cargando.value>,
) {
  error.value = ''
  cargando.value = origen
  try {
    await sesion.ingresar(nombre, contrasena)
    const volver = typeof ruta.query.volver === 'string' ? ruta.query.volver : null
    await router.replace(volver ?? sesion.inicio)
  } catch (e) {
    error.value = e instanceof ErrorApi ? e.message : 'No se pudo ingresar. Intente otra vez.'
  } finally {
    cargando.value = null
  }
}

function enviar() {
  if (!usuario.value.trim() || !clave.value) {
    error.value = 'Escriba su usuario y su clave.'
    return
  }
  entrar(usuario.value, clave.value, 'formulario')
}
</script>

<template>
  <main class="ingreso">
    <div class="columna">
      <PlMarca :alto="52" class="logo" />

      <form class="tarjeta" novalidate @submit.prevent="enviar">
        <h1>Ingresar</h1>
        <label class="campo">
          <span>Usuario</span>
          <input
            v-model="usuario"
            name="usuario"
            autocomplete="username"
            autocapitalize="none"
            spellcheck="false"
            :aria-invalid="error ? true : undefined"
            aria-describedby="ingreso-error"
          />
        </label>
        <label class="campo">
          <span>Clave</span>
          <input
            v-model="clave"
            name="clave"
            type="password"
            autocomplete="current-password"
            :aria-invalid="error ? true : undefined"
            aria-describedby="ingreso-error"
          />
        </label>
        <p id="ingreso-error" class="error" role="alert">{{ error }}</p>
        <PlBoton tipo="submit" tamano="campo" ancho :cargando="cargando === 'formulario'">
          <template #icono><LogIn aria-hidden="true" /></template>
          Ingresar
        </PlBoton>
      </form>

      <section class="demo" aria-labelledby="demo-titulo">
        <h2 id="demo-titulo">Usuarios de demostración</h2>
        <p class="nota">
          Datos sintéticos. La clave de ambos es <span class="mono">{{ CLAVE_DEMO }}</span
          >.
        </p>
        <div class="accesos">
          <button
            type="button"
            class="acceso"
            :disabled="cargando !== null"
            @click="entrar('campo.demo', CLAVE_DEMO, 'campo.demo')"
          >
            <span class="acceso-icono" aria-hidden="true"><ScanLine /></span>
            <span class="acceso-texto">
              <strong>Encargado de campo</strong>
              <span class="mono">campo.demo</span>
              <span class="detalle">Marcaje por escaneo · APK</span>
            </span>
            <span v-if="cargando === 'campo.demo'" class="giro" aria-label="Ingresando" />
          </button>
          <button
            type="button"
            class="acceso"
            :disabled="cargando !== null"
            @click="entrar('admin.demo', CLAVE_DEMO, 'admin.demo')"
          >
            <span class="acceso-icono" aria-hidden="true"><LayoutDashboard /></span>
            <span class="acceso-texto">
              <strong>Administración</strong>
              <span class="mono">admin.demo</span>
              <span class="detalle">Panel web · conciliación y pre-planilla</span>
            </span>
            <span v-if="cargando === 'admin.demo'" class="giro" aria-label="Ingresando" />
          </button>
        </div>
      </section>
    </div>
  </main>
</template>

<style scoped>
.ingreso {
  min-height: 100dvh;
  display: grid;
  place-items: start center;
  padding: var(--e-10) var(--e-4) var(--e-8);
}
.columna {
  width: 100%;
  max-width: 26rem;
  display: grid;
  gap: var(--e-6);
}
.logo {
  justify-self: center;
  max-width: 100%;
}
.tarjeta {
  display: grid;
  gap: var(--e-4);
  padding: var(--e-6);
  background: var(--superficie);
  border: 1px solid var(--borde);
  border-radius: var(--radio-l);
}
h1 {
  font-size: var(--t-xl);
  font-weight: 800;
}
.campo {
  display: grid;
  gap: 6px;
  font-weight: 700;
  font-size: var(--t-s);
}
.campo input {
  height: var(--toque);
  padding: 0 var(--e-4);
  border: 1px solid var(--borde-campo);
  border-radius: var(--radio-m);
  background: var(--superficie);
  font-size: var(--t-m);
  font-weight: 600;
}
.campo input:focus-visible {
  outline-offset: 0;
  border-color: var(--accion);
}
.campo input[aria-invalid='true'] {
  border-color: var(--rechazo);
}
.error {
  min-height: 1.4em;
  margin: -6px 0 -4px;
  color: var(--rechazo);
  font-size: var(--t-s);
  font-weight: 700;
}
.error:empty {
  min-height: 0;
  margin: 0;
}
.demo h2 {
  font-size: var(--t-m);
  font-weight: 800;
}
.nota {
  margin: 4px 0 var(--e-3);
  color: var(--texto-2);
  font-size: var(--t-s);
}
.accesos {
  display: grid;
  gap: var(--e-3);
}
.acceso {
  display: flex;
  align-items: center;
  gap: var(--e-4);
  width: 100%;
  min-height: 76px;
  padding: var(--e-3) var(--e-4);
  background: var(--superficie);
  border: 1px solid var(--borde);
  border-radius: var(--radio-m);
  text-align: left;
  cursor: pointer;
  transition:
    transform var(--paso) var(--resorte),
    border-color var(--paso) ease-out;
}
.acceso:hover:not(:disabled) {
  border-color: var(--accion);
}
.acceso:active:not(:disabled) {
  transform: scale(0.98);
}
.acceso:disabled {
  cursor: progress;
}
.acceso-icono {
  display: grid;
  place-items: center;
  width: 48px;
  height: 48px;
  flex: none;
  border-radius: 50%;
  background: var(--accion-suave);
  color: var(--accion);
}
.acceso-icono svg {
  width: 24px;
  height: 24px;
}
.acceso-texto {
  display: grid;
  gap: 1px;
  flex: 1;
}
.acceso-texto strong {
  font-size: var(--t-m);
}
.acceso-texto .mono {
  font-size: var(--t-xs);
  color: var(--texto-2);
}
.detalle {
  font-size: var(--t-xs);
  color: var(--texto-2);
}
.giro {
  width: 20px;
  height: 20px;
  border: 2.5px solid var(--accion);
  border-right-color: transparent;
  border-radius: 50%;
  animation: giro 700ms linear infinite;
}
@keyframes giro {
  to {
    transform: rotate(1turn);
  }
}
@media (min-width: 900px) {
  .ingreso {
    place-items: center;
  }
}
</style>
