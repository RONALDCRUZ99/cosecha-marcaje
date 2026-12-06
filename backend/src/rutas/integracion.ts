/**
 * Rutas de administración de la integración con la planilla: conexión, exploración de la
 * API ("cargar la API"), perfiles de mapeo, vista previa y sincronización.
 */
import { Hono } from 'hono'
import { HTTPException } from 'hono/http-exception'
import { aplicarPerfil, validarPerfil } from '@compartido/mapeo/aplicar'
import { huellaEsquema } from '@compartido/mapeo/esquema'
import type { Esquema, Relacion } from '@compartido/mapeo/tipos'
import type { VariablesSesion } from '../auth/sesion'
import { ErrorIntegracion } from '../integracion/clienteHttp'
import {
  configPublica,
  type ConfigFuentePlanilla,
  type FuentePlanilla,
} from '../integracion/fuentePlanilla'
import type { DestinoPlanilla, RepositorioPerfiles } from '../integracion/perfiles'
import type { Bitacora } from '../log/bitacora'

interface Dependencias {
  fuente: FuentePlanilla
  perfiles: RepositorioPerfiles
  bitacora: Bitacora
  reloj: () => Date
  /** Solo demo: versión que publica la API de planilla simulada. */
  versionPlanilla: { leer: () => Promise<number>; fijar: (v: 1 | 2) => Promise<void> }
  /** Registros de muestra para la vista previa de los perfiles de salida. */
  muestraSalida: () => Promise<unknown[]>
}

export function rutasIntegracion({
  fuente,
  perfiles,
  bitacora,
  reloj,
  versionPlanilla,
  muestraSalida,
}: Dependencias) {
  const r = new Hono<{ Variables: VariablesSesion }>()
  const dispositivo = (c: { req: { header: (n: string) => string | undefined } }) =>
    c.req.header('X-Dispositivo') ?? 'web-admin'

  // ── Conexión y filtros ────────────────────────────────────────────────────

  r.get('/planilla', async (c) => {
    return c.json({
      configuracion: configPublica(await fuente.configuracion()),
      ultimaSincronizacion: await fuente.ultimoResultado(),
    })
  })

  r.put('/planilla', async (c) => {
    const cuerpo = (await c.req.json().catch(() => null)) as Partial<ConfigFuentePlanilla> | null
    if (!cuerpo || typeof cuerpo !== 'object') {
      throw new HTTPException(400, { message: 'Cuerpo inválido' })
    }
    const actual = await fuente.configuracion()
    const nueva = fusionarConfiguracion(actual, cuerpo)
    await fuente.guardarConfiguracion(nueva)
    await bitacora.registrar({
      tipo: 'configuracion-integracion',
      usuarioId: c.var.usuario.id,
      dispositivo: dispositivo(c),
      detalle: { urlBase: nueva.conexion.urlBase, filtros: nueva.filtros.length },
    })
    return c.json(configPublica(nueva))
  })

  // ── Explorar y sincronizar ────────────────────────────────────────────────

  r.post('/planilla/explorar', async (c) => {
    const cuerpo = (await c.req.json().catch(() => ({}))) as { destino?: DestinoPlanilla }
    const destino = cuerpo.destino ?? 'trabajadores'
    try {
      return c.json(await fuente.explorar(destino))
    } catch (error) {
      throw aHttp(error)
    }
  })

  r.post('/planilla/sincronizar', async (c) => {
    const resultado = await fuente.sincronizar()
    await bitacora.registrar({
      tipo: 'sincronizacion-planilla',
      usuarioId: c.var.usuario.id,
      dispositivo: dispositivo(c),
      detalle: {
        estado: resultado.estado,
        guardados: resultado.trabajadores?.guardados ?? null,
        mensaje: resultado.mensaje,
      },
    })
    return c.json(resultado)
  })

  r.get('/planilla/resultado', async (c) => c.json(await fuente.ultimoResultado()))

  // ── Solo demo: simular que el proveedor cambia su API ────────────────────

  r.get('/simulacion', async (c) => c.json({ versionPlanilla: await versionPlanilla.leer() }))

  r.put('/simulacion', async (c) => {
    const cuerpo = (await c.req.json().catch(() => null)) as { versionPlanilla?: unknown } | null
    const version = cuerpo?.versionPlanilla
    if (version !== 1 && version !== 2) {
      throw new HTTPException(400, { message: 'versionPlanilla debe ser 1 o 2' })
    }
    await versionPlanilla.fijar(version)
    await bitacora.registrar({
      tipo: 'configuracion-integracion',
      usuarioId: c.var.usuario.id,
      dispositivo: dispositivo(c),
      detalle: { simulacion: 'version-api-planilla', version },
    })
    return c.json({ versionPlanilla: version })
  })

  // ── Perfiles de mapeo ─────────────────────────────────────────────────────

  r.get('/perfiles', async (c) => {
    const lista = await perfiles.listar()
    return c.json(
      lista.map((p) => ({
        id: p.id,
        nombre: p.nombre,
        direccion: p.direccion,
        recurso: p.recurso,
        version: p.version,
        relaciones: p.relaciones.length,
        calibrado: p.huellaOrigen !== '',
        actualizado: p.actualizado,
      })),
    )
  })

  r.get('/perfiles/:id', async (c) => {
    const perfil = await perfiles.obtener(c.req.param('id'))
    if (!perfil) throw new HTTPException(404, { message: 'Perfil no encontrado' })
    return c.json({ perfil, validacion: validarPerfil(perfil) })
  })

  r.put('/perfiles/:id', async (c) => {
    const perfil = await perfiles.obtener(c.req.param('id'))
    if (!perfil) throw new HTTPException(404, { message: 'Perfil no encontrado' })
    const cuerpo = (await c.req.json().catch(() => null)) as {
      relaciones?: unknown
      esquemaOrigen?: unknown
      esquemaDestino?: unknown
    } | null
    const relaciones = leerRelaciones(cuerpo?.relaciones)
    const esquemaOrigen = cuerpo?.esquemaOrigen
      ? leerEsquema(cuerpo.esquemaOrigen)
      : perfil.esquemaOrigen
    // En la salida, el destino es el contrato que publica el ERP (lo trae el mapeador).
    const esquemaDestino =
      perfil.direccion === 'salida' && cuerpo?.esquemaDestino
        ? leerEsquema(cuerpo.esquemaDestino)
        : perfil.esquemaDestino

    const candidato = { ...perfil, relaciones, esquemaOrigen, esquemaDestino }
    const validacion = validarPerfil(candidato)
    if (!validacion.valido) {
      return c.json({ error: 'El perfil tiene errores', validacion }, 422)
    }
    const guardado = {
      ...candidato,
      version: perfil.version + 1,
      huellaOrigen: esquemaOrigen.campos.length
        ? huellaEsquema(esquemaOrigen)
        : perfil.huellaOrigen,
      ...(perfil.direccion === 'salida' && esquemaDestino.campos.length
        ? { huellaDestino: huellaEsquema(esquemaDestino) }
        : {}),
      actualizado: reloj().toISOString(),
    }
    await perfiles.guardar(guardado)
    await bitacora.registrar({
      tipo: 'perfil-actualizado',
      usuarioId: c.var.usuario.id,
      dispositivo: dispositivo(c),
      detalle: { perfil: guardado.id, version: guardado.version },
    })
    return c.json({ perfil: guardado, validacion })
  })

  /** Muestra cómo quedarían los registros con el perfil (o con relaciones aún sin guardar). */
  r.post('/perfiles/:id/vista-previa', async (c) => {
    const perfil = await perfiles.obtener(c.req.param('id'))
    if (!perfil) throw new HTTPException(404, { message: 'Perfil no encontrado' })
    const cuerpo = (await c.req.json().catch(() => ({}))) as {
      relaciones?: unknown
      registros?: unknown
      esquemaOrigen?: unknown
      esquemaDestino?: unknown
    }
    const relaciones =
      cuerpo.relaciones !== undefined ? leerRelaciones(cuerpo.relaciones) : perfil.relaciones
    const esquemaOrigen = cuerpo.esquemaOrigen
      ? leerEsquema(cuerpo.esquemaOrigen)
      : perfil.esquemaOrigen
    const esquemaDestino =
      perfil.direccion === 'salida' && cuerpo.esquemaDestino
        ? leerEsquema(cuerpo.esquemaDestino)
        : perfil.esquemaDestino

    let registros: unknown[]
    if (Array.isArray(cuerpo.registros)) {
      registros = cuerpo.registros.slice(0, 20)
    } else if (perfil.direccion === 'salida') {
      registros = await muestraSalida()
    } else {
      const config = await fuente.configuracion()
      const recurso = config.recursos.find((x) => x.perfilId === perfil.id)
      if (!recurso)
        throw new HTTPException(400, { message: 'El perfil no está asociado a un recurso' })
      try {
        registros = (await fuente.explorar(recurso.destino)).muestra
      } catch (error) {
        throw aHttp(error)
      }
    }
    const candidato = { ...perfil, relaciones, esquemaOrigen, esquemaDestino }
    return c.json({
      validacion: validarPerfil(candidato),
      resultados: registros.map((origen) => ({ origen, ...aplicarPerfil(candidato, origen) })),
    })
  })

  return r
}

function aHttp(error: unknown): HTTPException {
  if (error instanceof ErrorIntegracion) {
    return new HTTPException(502, { message: `No se pudo consultar la API: ${error.message}` })
  }
  throw error
}

// ── Validación de entradas ───────────────────────────────────────────────────

function leerRelaciones(valor: unknown): Relacion[] {
  if (!Array.isArray(valor) || valor.length > 500) {
    throw new HTTPException(400, { message: 'relaciones debe ser una lista' })
  }
  return valor.map((r, i) => {
    if (typeof r !== 'object' || r === null || typeof (r as Relacion).destino !== 'string') {
      throw new HTTPException(400, { message: `Relación ${i} inválida: falta "destino"` })
    }
    const rel = r as Relacion
    if (rel.origen !== undefined && typeof rel.origen !== 'string') {
      throw new HTTPException(400, { message: `Relación ${i}: "origen" debe ser texto` })
    }
    return rel
  })
}

function leerEsquema(valor: unknown): Esquema {
  const campos = (valor as Esquema | undefined)?.campos
  if (!Array.isArray(campos) || campos.some((c) => typeof c?.ruta !== 'string')) {
    throw new HTTPException(400, { message: 'esquemaOrigen inválido' })
  }
  return { campos }
}

/** Mezcla los cambios con la configuración actual, conservando secretos enmascarados. */
function fusionarConfiguracion(
  actual: ConfigFuentePlanilla,
  cambios: Partial<ConfigFuentePlanilla>,
): ConfigFuentePlanilla {
  const conexion = { ...actual.conexion, ...cambios.conexion }
  if (cambios.conexion?.paginacion) {
    conexion.paginacion = { ...actual.conexion.paginacion, ...cambios.conexion.paginacion }
  }
  const auth = cambios.conexion?.autenticacion
  if (auth) {
    const previa = actual.conexion.autenticacion
    const enmascarado = (v: string | undefined) => v === undefined || v.startsWith('••••')
    if (auth.tipo === 'apiKey' && previa.tipo === 'apiKey' && enmascarado(auth.valor)) {
      conexion.autenticacion = { ...auth, valor: previa.valor }
    } else if (auth.tipo === 'bearer' && previa.tipo === 'bearer' && enmascarado(auth.token)) {
      conexion.autenticacion = { ...auth, token: previa.token }
    } else if (auth.tipo === 'basica' && previa.tipo === 'basica' && enmascarado(auth.clave)) {
      conexion.autenticacion = { ...auth, clave: previa.clave }
    }
  }

  let url: URL
  try {
    url = new URL(conexion.urlBase)
  } catch {
    throw new HTTPException(400, { message: 'urlBase no es una URL válida' })
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new HTTPException(400, { message: 'urlBase debe ser http o https' })
  }
  if (
    !Number.isInteger(conexion.reintentos) ||
    conexion.reintentos < 0 ||
    conexion.reintentos > 10
  ) {
    throw new HTTPException(400, { message: 'reintentos debe estar entre 0 y 10' })
  }
  if (!Number.isInteger(conexion.tiempoMaxMs) || conexion.tiempoMaxMs < 500) {
    throw new HTTPException(400, { message: 'tiempoMaxMs debe ser al menos 500' })
  }

  const filtros = cambios.filtros ?? actual.filtros
  if (
    !Array.isArray(filtros) ||
    filtros.some(
      (f) =>
        typeof f?.campo !== 'string' ||
        (f.operador !== 'en' && f.operador !== 'no-en') ||
        !Array.isArray(f.valores),
    )
  ) {
    throw new HTTPException(400, { message: 'filtros inválidos' })
  }

  return {
    conexion,
    recursos: cambios.recursos ?? actual.recursos,
    filtros,
    actividadesHabilitadas: cambios.actividadesHabilitadas ?? actual.actividadesHabilitadas,
  }
}
