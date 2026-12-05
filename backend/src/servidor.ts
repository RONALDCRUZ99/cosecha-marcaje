import { serve } from '@hono/node-server'
import { AlmacenJson } from './almacen/almacen'
import { crearApp } from './app'
import { leerConfig } from './config'
import { generarDatosDemo } from './datos/generador'
import { RepositorioDatos } from './datos/repositorio'

const config = leerConfig()
const almacen = new AlmacenJson(config.dirDatos)

// Primera vez: cargar los datos de ejemplo para que la demo no arranque vacía.
const repositorio = new RepositorioDatos(almacen)
if (!(await repositorio.resumen()).cargados) {
  await repositorio.reemplazarTodo(
    generarDatosDemo({
      semilla: config.semillaDatos,
      fechaFin: new Date().toISOString().slice(0, 10),
    }),
  )
  console.log('Datos de ejemplo generados.')
}

const app = crearApp({ config, almacen })

serve({ fetch: app.fetch, port: config.puerto }, ({ port }) => {
  console.log(`Backend de cosecha escuchando en http://localhost:${port}`)
})
