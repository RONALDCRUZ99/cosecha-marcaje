<script setup lang="ts">
import { ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ChevronRight, LayoutDashboard, LogIn, ScanLine, WifiOff } from 'lucide-vue-next'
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
    <div class="portada" aria-hidden="true" />

    <div class="contenido">
      <section class="lema">
        <p class="sello"><ScanLine aria-hidden="true" /> Marcaje de cosecha por jabas</p>
        <p class="titular">Cada jaba, contada una sola vez.</p>
        <p class="bajada">
          Se escanea el QR del cosechero y el código de la jaba. Lo marcado llega a la pre-planilla
          y de ahí al ERP.
        </p>
        <ul class="puntos">
          <li><WifiOff aria-hidden="true" /> Marca sin señal</li>
          <li><ScanLine aria-hidden="true" /> Celular, PDA o lector</li>
        </ul>
      </section>

      <div class="vidrio">
        <PlMarca :alto="40" class="logo" />

        <form class="formulario" novalidate @submit.prevent="enviar">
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
          <div class="demo-cabeza">
            <h2 id="demo-titulo">Probar la demo</h2>
            <p class="nota">
              Datos sintéticos · clave <span class="mono">{{ CLAVE_DEMO }}</span>
            </p>
          </div>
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
                <span class="detalle"><span class="mono">campo.demo</span> · APK</span>
              </span>
              <span v-if="cargando === 'campo.demo'" class="giro" aria-label="Ingresando" />
              <ChevronRight v-else class="flecha" aria-hidden="true" />
            </button>
            <button
              type="button"
              class="acceso"
              :disabled="cargando !== null"
              @click="entrar('admin.demo', CLAVE_DEMO, 'admin.demo')"
            >
              <span class="acceso-icono acceso-icono--dato" aria-hidden="true"
                ><LayoutDashboard
              /></span>
              <span class="acceso-texto">
                <strong>Administración</strong>
                <span class="detalle"><span class="mono">admin.demo</span> · panel web</span>
              </span>
              <span v-if="cargando === 'admin.demo'" class="giro" aria-label="Ingresando" />
              <ChevronRight v-else class="flecha" aria-hidden="true" />
            </button>
          </div>
        </section>
      </div>
    </div>
  </main>
</template>

<style scoped>
.ingreso {
  position: relative;
  min-height: 100dvh;
  isolation: isolate;
  color: var(--texto);
  background: #17251e;
}

/* Portada: la foto a pantalla completa con un velo oscuro que asegura el contraste del texto
   blanco del lema. El velo es funcional (legibilidad), no adorno. */
.portada {
  position: fixed;
  inset: 0;
  z-index: -1;
  background:
    linear-gradient(180deg, rgb(10 20 15 / 0.55), rgb(10 20 15 / 0.25) 35%, rgb(10 20 15 / 0.7)),
    url('@/assets/portada/ingreso-alto.jpg') center top / cover no-repeat;
}
@media (min-width: 900px) {
  .portada {
    background:
      linear-gradient(90deg, rgb(10 20 15 / 0.78), rgb(10 20 15 / 0.35) 55%, rgb(10 20 15 / 0.15)),
      url('@/assets/portada/ingreso-ancho.jpg') 35% center / cover no-repeat;
  }
}

.contenido {
  width: 100%;
  max-width: 72rem;
  min-height: 100dvh;
  margin: 0 auto;
  padding: 30vh var(--e-4) var(--e-6);
  display: grid;
  align-content: end;
  gap: var(--e-6);
}

/* Lema sobre la foto */
.lema {
  color: #fff;
  display: grid;
  gap: var(--e-3);
  max-width: 34rem;
}
.sello {
  justify-self: start;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 12px;
  border-radius: var(--radio-pildora);
  background: rgb(255 255 255 / 0.16);
  border: 1px solid rgb(255 255 255 / 0.28);
  backdrop-filter: blur(10px);
  -webkit-backdrop-filter: blur(10px);
  font-size: var(--t-xs);
  font-weight: 700;
}
.sello svg {
  width: 16px;
  height: 16px;
}
.titular {
  font-size: clamp(2rem, 1.4rem + 2.6vw, 3.5rem);
  line-height: 1.05;
  font-weight: 800;
  letter-spacing: -0.02em;
  text-wrap: balance;
}
.bajada {
  display: none;
  font-size: var(--t-m);
  line-height: 1.5;
  color: rgb(255 255 255 / 0.88);
  max-width: 30rem;
}
.puntos {
  display: none;
  list-style: none;
  padding: 0;
  margin: var(--e-2) 0 0;
  gap: var(--e-5);
  font-size: var(--t-s);
  font-weight: 700;
}
.puntos li {
  display: inline-flex;
  align-items: center;
  gap: var(--e-2);
}
.puntos svg {
  width: 18px;
  height: 18px;
}

/* Tarjeta de vidrio: blanco casi opaco + desenfoque. Con 0.82 de blanco sobre el velo más
   oscuro el texto carbón sigue por encima de 7:1. */
.vidrio {
  width: 100%;
  max-width: 27rem;
  justify-self: center;
  display: grid;
  gap: var(--e-5);
  padding: var(--e-6);
  border-radius: 24px;
  background: rgb(255 255 255 / 0.82);
  border: 1px solid rgb(255 255 255 / 0.6);
  box-shadow:
    0 1px 0 rgb(255 255 255 / 0.7) inset,
    0 24px 60px rgb(5 12 9 / 0.35);
  backdrop-filter: blur(22px) saturate(1.5);
  -webkit-backdrop-filter: blur(22px) saturate(1.5);
}
@supports not ((backdrop-filter: blur(1px)) or (-webkit-backdrop-filter: blur(1px))) {
  .vidrio {
    background: rgb(255 255 255 / 0.96);
  }
}
.logo {
  max-width: 100%;
}
.formulario {
  display: grid;
  gap: var(--e-4);
}
h1 {
  font-size: var(--t-xl);
  font-weight: 800;
  letter-spacing: -0.01em;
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
  background: rgb(255 255 255 / 0.9);
  font-size: var(--t-m);
  font-weight: 600;
}
.campo input:focus-visible {
  outline-offset: 0;
  border-color: var(--accion);
  background: #fff;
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

/* Accesos demo */
.demo {
  display: grid;
  gap: var(--e-3);
  padding-top: var(--e-5);
  border-top: 1px solid rgb(17 26 22 / 0.1);
}
.demo-cabeza {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 4px var(--e-3);
}
.demo h2 {
  font-size: var(--t-m);
  font-weight: 800;
}
.nota {
  color: var(--texto-2);
  font-size: var(--t-xs);
  font-weight: 600;
}
.accesos {
  display: grid;
  gap: var(--e-2);
}
.acceso {
  display: flex;
  align-items: center;
  gap: var(--e-3);
  width: 100%;
  min-height: 64px;
  padding: var(--e-2) var(--e-3);
  background: rgb(255 255 255 / 0.75);
  border: 1px solid rgb(255 255 255 / 0.9);
  border-radius: var(--radio-m);
  text-align: left;
  cursor: pointer;
  transition:
    transform var(--paso) var(--resorte),
    background-color var(--paso) ease-out,
    border-color var(--paso) ease-out;
}
.acceso:hover:not(:disabled) {
  background: #fff;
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
  width: 44px;
  height: 44px;
  flex: none;
  border-radius: var(--radio-s);
  background: var(--accion-suave);
  color: var(--accion);
}
.acceso-icono--dato {
  background: var(--dato-fondo);
  color: var(--dato);
}
.acceso-icono svg {
  width: 22px;
  height: 22px;
}
.acceso-texto {
  display: grid;
  gap: 1px;
  flex: 1;
}
.acceso-texto strong {
  font-size: var(--t-s);
  font-weight: 800;
}
.detalle {
  font-size: var(--t-xs);
  color: var(--texto-2);
}
.flecha {
  width: 20px;
  height: 20px;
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
  .contenido {
    grid-template-columns: 1fr auto;
    align-content: center;
    align-items: center;
    gap: var(--e-10);
    padding: var(--e-10) var(--e-8);
  }
  .vidrio {
    width: 27rem;
    padding: var(--e-8);
  }
  .puntos {
    display: flex;
  }
  .bajada {
    display: block;
  }
}
</style>
