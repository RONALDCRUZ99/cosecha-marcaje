<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { CircleAlert, CircleCheck, Save } from 'lucide-vue-next'
import { aCentimos, aSoles } from '@compartido/dinero'
import PlBoton from '@/componentes/PlBoton.vue'
import { panel, type ConfiguracionCosecha } from '@/api/admin'
import { ErrorApi } from '@/api/cliente'

/** Formulario en unidades de pantalla (soles, no céntimos). */
const f = reactive({
  tarifaJaba: '',
  tarifaHora: '',
  metaJabasDia: '',
  bonoJabaSobreMeta: '',
  pesoPromedioKg: '',
  toleranciaConciliacion: '',
  patronSku: '',
  patronTrabajador: '',
  minutosMaxGrupo: '',
})
const errores = ref<Record<string, string>>({})
const cargando = ref(true)
const guardando = ref(false)
const resultado = ref<{ tipo: 'ok' | 'error'; texto: string } | null>(null)

function llenar(c: ConfiguracionCosecha) {
  f.tarifaJaba = dosDecimales(aSoles(c.parametrosPago.tarifaJaba))
  f.tarifaHora = dosDecimales(aSoles(c.parametrosPago.tarifaHora))
  f.metaJabasDia = String(c.parametrosPago.metaJabasDia)
  f.bonoJabaSobreMeta = dosDecimales(aSoles(c.parametrosPago.bonoJabaSobreMeta))
  f.pesoPromedioKg = String(c.pesoPromedioKg)
  f.toleranciaConciliacion = String(c.toleranciaConciliacion)
  f.patronSku = c.lectura.patronSku
  f.patronTrabajador = c.lectura.patronTrabajador
  f.minutosMaxGrupo = c.lectura.minutosMaxGrupo === null ? '' : String(c.lectura.minutosMaxGrupo)
}

onMounted(async () => {
  try {
    llenar(await panel.configuracion())
  } catch (e) {
    resultado.value = {
      tipo: 'error',
      texto: e instanceof ErrorApi ? e.message : 'No se pudo cargar.',
    }
  } finally {
    cargando.value = false
  }
})

const dosDecimales = (n: number) => n.toFixed(2)

/** Número escrito con coma o punto; NaN si no es número. */
const leer = (v: string) => (v.trim() === '' ? NaN : Number(v.replace(',', '.')))
const soles = (v: string) => {
  const n = leer(v)
  return Number.isFinite(n) ? aCentimos(n) : NaN
}

/** Ruta del servidor → campo del formulario. */
const CAMPO: Record<string, keyof typeof f> = {
  'parametrosPago.tarifaJaba': 'tarifaJaba',
  'parametrosPago.tarifaHora': 'tarifaHora',
  'parametrosPago.metaJabasDia': 'metaJabasDia',
  'parametrosPago.bonoJabaSobreMeta': 'bonoJabaSobreMeta',
  pesoPromedioKg: 'pesoPromedioKg',
  toleranciaConciliacion: 'toleranciaConciliacion',
  'lectura.patronSku': 'patronSku',
  'lectura.patronTrabajador': 'patronTrabajador',
  'lectura.minutosMaxGrupo': 'minutosMaxGrupo',
}

async function guardar() {
  guardando.value = true
  errores.value = {}
  resultado.value = null
  const c: ConfiguracionCosecha = {
    parametrosPago: {
      tarifaJaba: soles(f.tarifaJaba),
      tarifaHora: soles(f.tarifaHora),
      metaJabasDia: leer(f.metaJabasDia),
      bonoJabaSobreMeta: soles(f.bonoJabaSobreMeta),
    },
    pesoPromedioKg: leer(f.pesoPromedioKg),
    toleranciaConciliacion: leer(f.toleranciaConciliacion),
    lectura: {
      patronSku: f.patronSku.trim(),
      patronTrabajador: f.patronTrabajador.trim(),
      minutosMaxGrupo: f.minutosMaxGrupo.trim() === '' ? null : leer(f.minutosMaxGrupo),
    },
  }
  try {
    llenar(await panel.guardarConfiguracion(c))
    resultado.value = {
      tipo: 'ok',
      texto:
        'Configuración guardada. Los cálculos nuevos ya la usan; los reportes creados antes no cambian.',
    }
  } catch (e) {
    if (e instanceof ErrorApi && e.errores.length) {
      errores.value = Object.fromEntries(
        e.errores.map((x) => [CAMPO[x.campo] ?? x.campo, x.mensaje]),
      )
      resultado.value = { tipo: 'error', texto: 'Revise los campos marcados.' }
    } else {
      resultado.value = {
        tipo: 'error',
        texto: e instanceof ErrorApi ? e.message : 'No se pudo guardar.',
      }
    }
  } finally {
    guardando.value = false
  }
}

const grupos = computed(
  () =>
    [
      {
        titulo: 'Pago',
        nota: 'Destajo paga por jaba; jornal por hora; mixto, jornal más un bono por cada jaba sobre la meta del día.',
        campos: [
          { id: 'tarifaJaba', etiqueta: 'Tarifa por jaba', unidad: 'S/', modo: 'decimal' },
          { id: 'tarifaHora', etiqueta: 'Tarifa por hora', unidad: 'S/', modo: 'decimal' },
          {
            id: 'metaJabasDia',
            etiqueta: 'Meta de jabas por día',
            unidad: 'jabas',
            modo: 'numeric',
          },
          {
            id: 'bonoJabaSobreMeta',
            etiqueta: 'Bono por jaba sobre la meta',
            unidad: 'S/',
            modo: 'decimal',
          },
        ],
      },
      {
        titulo: 'Cosecha y conciliación',
        nota: 'El peso promedio estima los kilos; la tolerancia decide cuándo un lote «no cuadra» con el parte.',
        campos: [
          {
            id: 'pesoPromedioKg',
            etiqueta: 'Peso promedio por jaba',
            unidad: 'kg',
            modo: 'decimal',
          },
          {
            id: 'toleranciaConciliacion',
            etiqueta: 'Tolerancia de conciliación',
            unidad: '±%',
            modo: 'decimal',
          },
        ],
      },
      {
        titulo: 'Lectura de códigos',
        nota: 'Cómo distingue el escáner un fotocheck de una jaba. El identificador puede ser DNI, código u otro.',
        campos: [
          {
            id: 'patronTrabajador',
            etiqueta: 'Patrón del fotocheck',
            unidad: '',
            modo: 'text',
            mono: true,
          },
          {
            id: 'patronSku',
            etiqueta: 'Patrón de la etiqueta de jaba',
            unidad: '',
            modo: 'text',
            mono: true,
          },
          {
            id: 'minutosMaxGrupo',
            etiqueta: 'Minutos máximos entre fotocheck y jaba',
            unidad: 'min',
            modo: 'numeric',
            ayuda: 'Vacío = sin límite',
          },
        ],
      },
    ] as const,
)
</script>

<template>
  <div class="pagina">
    <header class="pagina-cabecera">
      <div>
        <h1>Configuración</h1>
        <p>Parámetros de cosecha de la demo. Los reportes ya creados conservan los suyos.</p>
      </div>
    </header>

    <p v-if="cargando" class="cargando">Cargando…</p>

    <form v-else class="formulario" novalidate @submit.prevent="guardar">
      <fieldset v-for="g in grupos" :key="g.titulo" class="bloque grupo">
        <legend class="solo-lector">{{ g.titulo }}</legend>
        <div class="bloque-cabecera">
          <h2 aria-hidden="true">{{ g.titulo }}</h2>
        </div>
        <p class="nota">{{ g.nota }}</p>
        <div class="campos">
          <label v-for="c in g.campos" :key="c.id" class="control">
            {{ c.etiqueta }}
            <span class="con-unidad">
              <input
                v-model="f[c.id]"
                :class="{ mono: 'mono' in c && c.mono }"
                :inputmode="c.modo"
                :aria-invalid="errores[c.id] ? true : undefined"
                :aria-describedby="`e-${c.id}`"
                spellcheck="false"
                autocomplete="off"
              />
              <span v-if="c.unidad" class="unidad">{{ c.unidad }}</span>
            </span>
            <span :id="`e-${c.id}`" :class="errores[c.id] ? 'control-error' : 'ayuda'">
              {{ errores[c.id] ?? ('ayuda' in c ? c.ayuda : '') }}
            </span>
          </label>
        </div>
      </fieldset>

      <div class="pie">
        <PlBoton tipo="submit" :cargando="guardando">
          <template #icono><Save aria-hidden="true" /></template>
          Guardar configuración
        </PlBoton>
        <p
          v-if="resultado"
          class="aviso"
          :class="resultado.tipo === 'ok' ? 'aviso--ok' : 'aviso--error'"
          role="status"
        >
          <component :is="resultado.tipo === 'ok' ? CircleCheck : CircleAlert" aria-hidden="true" />
          <span>{{ resultado.texto }}</span>
        </p>
      </div>
    </form>
  </div>
</template>

<style scoped>
.formulario {
  display: grid;
  gap: var(--e-5);
}
.grupo {
  margin: 0;
  padding: 0 0 var(--e-5);
  min-width: 0;
}
.nota {
  padding: 0 var(--e-5);
  color: var(--texto-2);
  font-size: var(--t-s);
}
.campos {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(15rem, 1fr));
  gap: var(--e-4) var(--e-5);
  padding: var(--e-4) var(--e-5) 0;
}
.con-unidad {
  position: relative;
  display: block;
}
.con-unidad input {
  width: 100%;
  padding-right: 3.2rem;
}
.unidad {
  position: absolute;
  right: 12px;
  top: 50%;
  transform: translateY(-50%);
  color: var(--texto-2);
  font-weight: 800;
}
.ayuda {
  color: var(--texto-2);
  font-weight: 600;
}
.pie {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--e-4);
}
</style>
