import { serve } from '@hono/node-server'
import { serveStatic } from '@hono/node-server/serve-static'
import { AlmacenJson } from './almacen/almacen'
import { crearApp } from './app'
import { leerConfig } from './config'
import { generarDatosDemo } from './datos/generador'
import { RepositorioDatos } from './datos/repositorio'
import { FuentePlanilla } from './integracion/fuentePlanilla'
import { RepositorioPerfiles } from './integracion/perfiles'

const config = leerConfig()
const almacen = new AlmacenJson(config.dirDatos)

// Primera vez: cargar los datos de ejemplo para que la demo no arranque vacía.
const repositorio = new RepositorioDatos(almacen)
if (!(await repositorio.resumen()).cargados) {
  await repositorio.reemplazarTodo(
    generarDatosDemo({
      semilla: config.semillaDatos,
      // Fecha local del servidor (TZ), no la de UTC: en Lima, de noche UTC ya es mañana.
      fechaFin: new Date().toLocaleDateString('en-CA'),
    }),
  )
  console.log('Datos de ejemplo generados.')
}

const app = crearApp({ config, almacen })

// Despliegue en un solo servicio: además de la API, este servidor entrega la web compilada.
// Las rutas de la app (/admin/…, /campo/…) devuelven index.html y el router de Vue decide.
if (config.dirWeb) {
  const esApi = (ruta: string) => ruta.startsWith('/api/') || ruta.startsWith('/externo/')
  app.use('*', async (c, siguiente) =>
    esApi(c.req.path) ? siguiente() : serveStatic({ root: config.dirWeb! })(c, siguiente),
  )
  app.get('*', async (c, siguiente) =>
    esApi(c.req.path)
      ? siguiente()
      : serveStatic({ root: config.dirWeb!, path: 'index.html' })(c, siguiente),
  )
  console.log(`Sirviendo la web desde ${config.dirWeb}`)
}

serve({ fetch: app.fetch, port: config.puerto }, async ({ port }) => {
  console.log(`Backend de cosecha escuchando en http://localhost:${port}`)

  // Primera sincronización con la API de planilla (la simulada vive en este mismo servidor,
  // por eso se hace cuando ya está escuchando).
  const fuente = new FuentePlanilla({
    almacen,
    externos: config.externos,
    perfiles: new RepositorioPerfiles(almacen),
    datos: repositorio,
    http: {
      fetch: (...args) => fetch(...args),
      esperar: (ms) => new Promise((resolver) => setTimeout(resolver, ms)),
    },
    reloj: () => new Date(),
  })
  if ((await fuente.ultimoResultado()) === null) {
    const resultado = await fuente.sincronizar()
    console.log(
      `Sincronización inicial con la planilla: ${resultado.estado} — ${resultado.mensaje}`,
    )
  }
})
