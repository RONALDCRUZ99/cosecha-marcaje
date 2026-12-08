/**
 * Aplicación HTTP. Se arma con sus dependencias inyectadas para poder probarla sin red ni
 * disco (`app.request(...)` en las pruebas).
 */
import { Hono } from 'hono'
import { cors } from 'hono/cors'
import { HTTPException } from 'hono/http-exception'
import type { Almacen } from './almacen/almacen'
import { requiereRol, requiereSesion, emitirToken, type VariablesSesion } from './auth/sesion'
import { autenticar, usuariosDemoPublicos } from './auth/usuarios'
import type { Config } from './config'
import { generarDatosDemo } from './datos/generador'
import { RepositorioDatos } from './datos/repositorio'
import { crearApiErp } from './externos/erp'
import { crearApiPlanilla } from './externos/planilla'
import { simulacionReal, type Simulacion } from './externos/simulacion'
import { ErrorIntegracion, type DependenciasHttp } from './integracion/clienteHttp'
import { DestinoErp } from './integracion/destinoErp'
import { FuentePlanilla } from './integracion/fuentePlanilla'
import { RepositorioPerfiles } from './integracion/perfiles'
import { Bitacora } from './log/bitacora'
import { OPENAPI } from './openapi'
import { RegistroCampo, ErrorRegistro } from './registro/registro'
import { ErrorReporte, Reportes } from './reportes/reportes'
import { rutasIntegracion } from './rutas/integracion'
import { rutasCampo, rutasOperacion } from './rutas/operacion'

const COLECCION_VERSION_PLANILLA = 'simulacion-version-planilla'

export interface Dependencias {
  config: Config
  almacen: Almacen
  reloj?: () => Date
  /** Azar y espera de las APIs externas simuladas (inyectables para pruebas). */
  simulacion?: Simulacion
  /** Cómo nuestro backend llama a las APIs externas (inyectable para pruebas). */
  http?: DependenciasHttp
}

const httpReal: DependenciasHttp = {
  fetch: (...args) => fetch(...args),
  esperar: (ms) => new Promise((resolver) => setTimeout(resolver, ms)),
}

export function crearApp({
  config,
  almacen,
  reloj = () => new Date(),
  simulacion = simulacionReal,
  http = httpReal,
}: Dependencias) {
  const bitacora = new Bitacora(almacen, reloj)
  const datos = new RepositorioDatos(almacen)
  const perfiles = new RepositorioPerfiles(almacen)
  const fuente = new FuentePlanilla({
    almacen,
    externos: config.externos,
    perfiles,
    datos,
    http,
    reloj,
  })
  const reportes = new Reportes(almacen, datos, reloj)
  const registro = new RegistroCampo({
    almacen,
    datos,
    bitacora,
    fechasEnviadas: () => reportes.fechasEnviadas(),
  })
  const destino = new DestinoErp({
    almacen,
    externos: config.externos,
    perfiles,
    reportes,
    bitacora,
    http,
    reloj,
  })
  /** Versión publicada por la API de planilla simulada (la demo puede "cambiarla"). */
  const versionPlanilla = {
    leer: async () =>
      (await almacen.leer<{ version: number }>(COLECCION_VERSION_PLANILLA, () => ({ version: 1 })))
        .version,
    fijar: (version: 1 | 2) => almacen.escribir(COLECCION_VERSION_PLANILLA, { version }),
  }
  /** Paquete del último reporte vigente: muestra para la vista previa del perfil de salida. */
  const muestraSalida = async () => {
    const vigentes = (await reportes.listar()).filter((r) => r.estado === 'vigente')
    const ultimo = vigentes.at(-1)
    return ultimo ? [ultimo.paquete] : []
  }
  const conSesion = requiereSesion(config.secretoToken, reloj)

  const app = new Hono<{ Variables: VariablesSesion }>()

  app.use('/api/*', cors())

  app.onError((error, c) => {
    if (error instanceof HTTPException) {
      return c.json({ error: error.message }, error.status)
    }
    if (error instanceof ErrorRegistro || error instanceof ErrorReporte) {
      return c.json({ error: error.message }, error.estadoHttp)
    }
    if (error instanceof ErrorIntegracion) {
      return c.json({ error: `No se pudo consultar la API externa: ${error.message}` }, 502)
    }
    console.error(error)
    return c.json({ error: 'Error interno del servidor' }, 500)
  })
  app.notFound((c) => c.json({ error: 'Ruta no encontrada' }, 404))

  // ── Público ────────────────────────────────────────────────────────────────

  app.get('/api/openapi.json', (c) => c.json(OPENAPI))

  app.get('/api/salud', (c) => c.json({ estado: 'ok', hora: reloj().toISOString() }))

  /** Para la pantalla de ingreso: qué usuarios demo existen (sin claves). */
  app.get('/api/auth/usuarios-demo', (c) => c.json(usuariosDemoPublicos()))

  app.post('/api/auth/login', async (c) => {
    const cuerpo = await c.req.json().catch(() => null)
    const usuario = textoCorto(cuerpo?.usuario)
    const clave = textoCorto(cuerpo?.clave)
    const dispositivo = textoCorto(cuerpo?.dispositivo) ?? 'desconocido'
    if (!usuario || !clave) {
      throw new HTTPException(400, { message: 'Ingrese usuario y clave' })
    }

    const encontrado = autenticar(usuario, clave)
    if (!encontrado) {
      await bitacora.registrar({
        tipo: 'inicio-sesion-fallido',
        usuarioId: null,
        dispositivo,
        detalle: { usuario },
      })
      throw new HTTPException(401, { message: 'Usuario o clave incorrectos' })
    }

    const { token, expira } = await emitirToken(
      encontrado,
      config.secretoToken,
      config.horasSesion,
      reloj(),
    )
    await bitacora.registrar({
      tipo: 'inicio-sesion',
      usuarioId: encontrado.id,
      dispositivo,
      detalle: { rol: encontrado.rol },
    })
    return c.json({ token, expira, usuario: encontrado })
  })

  // ── Con sesión ─────────────────────────────────────────────────────────────

  app.get('/api/auth/yo', conSesion, (c) => c.json(c.var.usuario))

  /** Catálogos para el inicio de labor (fundo → lote → centro de costo → actividad → labor). */
  app.get('/api/catalogos', conSesion, async (c) => {
    const catalogos = await datos.catalogos()
    if (!catalogos) throw new HTTPException(404, { message: 'Aún no hay catálogos cargados' })
    return c.json(catalogos)
  })

  /** Trabajadores (ya homologados y filtrados) para validar las lecturas en el dispositivo. */
  app.get('/api/trabajadores', conSesion, async (c) => c.json(await datos.trabajadores()))

  // ── Solo administrador ─────────────────────────────────────────────────────

  const admin = new Hono<{ Variables: VariablesSesion }>()
  admin.use('*', conSesion, requiereRol('admin'))

  admin.get('/datos', async (c) => c.json(await datos.resumen()))

  admin.post('/datos/restaurar', async (c) => {
    const generados = generarDatosDemo({
      semilla: config.semillaDatos,
      fechaFin: reloj().toISOString().slice(0, 10),
    })
    await datos.reemplazarTodo(generados)
    await perfiles.restaurar()
    await fuente.restaurar()
    await versionPlanilla.fijar(1)
    await destino.restaurar()
    await almacen.escribir('reportes', [])
    await almacen.escribir('registro-lotes', {})
    await bitacora.registrar({
      tipo: 'datos-restaurados',
      usuarioId: c.var.usuario.id,
      dispositivo: c.req.header('X-Dispositivo') ?? 'web-admin',
      detalle: { semilla: config.semillaDatos, jabas: generados.jabas.length },
    })
    return c.json(await datos.resumen())
  })

  admin.get('/bitacora', async (c) => {
    const limite = Math.min(Math.max(Number(c.req.query('limite')) || 100, 1), 1000)
    return c.json(await bitacora.listar(limite))
  })

  admin.route(
    '/integracion',
    rutasIntegracion({ fuente, perfiles, bitacora, reloj, versionPlanilla, muestraSalida }),
  )
  admin.route('/', rutasOperacion({ registro, reportes, destino, perfiles, bitacora, datos }))

  // Dispositivos de campo (también el administrador puede registrar).
  const campo = new Hono<{ Variables: VariablesSesion }>()
  campo.use('*', conSesion, requiereRol('campo', 'admin'))
  campo.route('/', rutasCampo({ registro, datos, reloj }))
  app.route('/api/campo', campo)

  app.route('/api/admin', admin)

  // ── APIs EXTERNAS SIMULADAS ────────────────────────────────────────────────
  // Viven en este mismo servidor solo por comodidad de la demo; se consumen por HTTP como si
  // fueran sistemas de otra empresa, con su propio formato, autenticación y errores.

  app.route(
    '/externo/planilla/v1',
    crearApiPlanilla({
      repositorio: datos,
      config: config.externos,
      simulacion,
      semilla: config.semillaDatos,
      version: versionPlanilla.leer,
    }),
  )
  app.route('/externo/erp/v1', crearApiErp({ almacen, config: config.externos, simulacion, reloj }))

  return app
}

/** Texto no vacío de hasta 200 caracteres, o `undefined`. */
function textoCorto(valor: unknown): string | undefined {
  if (typeof valor !== 'string') return undefined
  const limpio = valor.trim()
  return limpio.length > 0 && limpio.length <= 200 ? limpio : undefined
}
