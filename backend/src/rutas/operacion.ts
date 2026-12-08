/**
 * Rutas de la operación diaria: recepción desde los dispositivos de campo, anulaciones,
 * conciliación, pre-planilla, reportes y envío al ERP.
 */
import { Hono } from 'hono'
import { HTTPException } from 'hono/http-exception'
import { ESQUEMA_PAQUETE_COSECHA } from '@compartido/mapeo/canonico'
import { compararEsquemas } from '@compartido/mapeo/esquema'
import { sugerirRelaciones } from '@compartido/mapeo/sugerir'
import type { VariablesSesion } from '../auth/sesion'
import {
  configErpPublica,
  PERFIL_ERP,
  type ConfigDestinoErp,
  type DestinoErp,
} from '../integracion/destinoErp'
import type { RepositorioPerfiles } from '../integracion/perfiles'
import type { Bitacora } from '../log/bitacora'
import { validarConfiguracion } from '../datos/configuracion'
import type { RepositorioDatos } from '../datos/repositorio'
import type { LoteCampo, RegistroCampo } from '../registro/registro'
import { calcularTablero } from '../reportes/tablero'
import type { Reporte, Reportes } from '../reportes/reportes'

type Variables = { Variables: VariablesSesion }

interface Dependencias {
  registro: RegistroCampo
  reportes: Reportes
  destino: DestinoErp
  perfiles: RepositorioPerfiles
  bitacora: Bitacora
  datos: RepositorioDatos
}

/** Rutas para los dispositivos de campo (usuario de campo o administrador). */
export function rutasCampo({
  registro,
  datos,
  reloj = () => new Date(),
}: Pick<Dependencias, 'registro' | 'datos'> & { reloj?: () => Date }) {
  const r = new Hono<Variables>()

  /**
   * Lo que el dispositivo necesita para marcar sin conexión: cómo reconocer un fotocheck y
   * una etiqueta de jaba, la meta del día y la fecha del servidor (para no fiarse del reloj
   * del equipo). Se guarda en el dispositivo y se usa hasta la próxima conexión.
   */
  r.get('/configuracion', async (c) => {
    const configuracion = await datos.configuracion()
    if (!configuracion) throw new HTTPException(409, { message: 'Aún no hay configuración' })
    return c.json({
      lectura: configuracion.lectura,
      metaJabasDia: configuracion.parametrosPago.metaJabasDia,
      fechaServidor: reloj().toISOString(),
    })
  })

  r.post('/lotes', async (c) => {
    const lote = (await c.req.json().catch(() => null)) as LoteCampo | null
    if (!lote) throw new HTTPException(400, { message: 'Cuerpo inválido' })
    return c.json(await registro.recibir(lote, c.var.usuario))
  })

  return r
}

/** Rutas de administración de la operación. */
export function rutasOperacion({
  registro,
  reportes,
  destino,
  perfiles,
  bitacora,
  datos,
}: Dependencias) {
  const r = new Hono<Variables>()

  const rango = (c: { req: { query: (k: string) => string | undefined } }) => ({
    desde: c.req.query('desde') ?? '',
    hasta: c.req.query('hasta') ?? c.req.query('desde') ?? '',
  })

  r.post('/jabas/:id/anular', async (c) => {
    const { motivo } = ((await c.req.json().catch(() => ({}))) ?? {}) as { motivo?: string }
    return c.json(await registro.anularComoAdmin(c.req.param('id'), motivo ?? '', c.var.usuario))
  })

  r.get('/tablero', async (c) => {
    const fecha = c.req.query('fecha')
    if (fecha !== undefined && !/^\d{4}-\d{2}-\d{2}$/.test(fecha)) {
      throw new HTTPException(400, { message: 'fecha debe ser AAAA-MM-DD' })
    }
    const [catalogos, configuracion, trabajadores, jabas, horas, partes] = await Promise.all([
      datos.catalogos(),
      datos.configuracion(),
      datos.trabajadores(),
      datos.jabas(),
      datos.horas(),
      datos.partes(),
    ])
    if (!catalogos || !configuracion) {
      throw new HTTPException(409, { message: 'Aún no hay datos cargados' })
    }
    return c.json(
      calcularTablero(fecha, { configuracion, trabajadores, jabas, horas, partes }, catalogos),
    )
  })

  r.get('/configuracion', async (c) => {
    const configuracion = await datos.configuracion()
    if (!configuracion) throw new HTTPException(409, { message: 'Aún no hay configuración' })
    return c.json(configuracion)
  })

  r.put('/configuracion', async (c) => {
    const resultado = validarConfiguracion(await c.req.json().catch(() => null))
    if (!resultado.ok) {
      return c.json({ error: 'La configuración tiene errores', errores: resultado.errores }, 422)
    }
    await datos.guardarConfiguracion(resultado.valor)
    await bitacora.registrar({
      tipo: 'configuracion-actualizada',
      usuarioId: c.var.usuario.id,
      dispositivo: 'web-admin',
      detalle: {
        metaJabasDia: resultado.valor.parametrosPago.metaJabasDia,
        tolerancia: resultado.valor.toleranciaConciliacion,
      },
    })
    return c.json(resultado.valor)
  })

  r.get('/conciliacion', async (c) => {
    const { desde, hasta } = rango(c)
    return c.json(await reportes.conciliacion(desde, hasta))
  })

  r.get('/preplanilla', async (c) => {
    const { desde, hasta } = rango(c)
    return c.json(await reportes.preplanilla(desde, hasta))
  })

  // ── Reportes ("Enviar a reporte") ─────────────────────────────────────────

  r.get('/reportes', async (c) => c.json((await reportes.listar()).map(resumenReporte)))

  r.post('/reportes', async (c) => {
    const { desde, hasta } = ((await c.req.json().catch(() => ({}))) ?? {}) as {
      desde?: string
      hasta?: string
    }
    const reporte = await reportes.crear(desde ?? '', hasta ?? desde ?? '', c.var.usuario.id)
    await bitacora.registrar({
      tipo: 'reporte-creado',
      usuarioId: c.var.usuario.id,
      dispositivo: 'web-admin',
      detalle: { reporte: reporte.id, desde: reporte.desde, hasta: reporte.hasta },
    })
    return c.json(reporte, 201)
  })

  r.get('/reportes/:id', async (c) => c.json(await reportes.obtener(c.req.param('id'))))

  r.post('/reportes/:id/anular', async (c) => {
    const reporte = await reportes.anular(c.req.param('id'))
    await bitacora.registrar({
      tipo: 'reporte-anulado',
      usuarioId: c.var.usuario.id,
      dispositivo: 'web-admin',
      detalle: { reporte: reporte.id },
    })
    return c.json(resumenReporte(reporte))
  })

  r.post('/reportes/:id/enviar', async (c) => {
    return c.json(await destino.enviar(c.req.param('id'), c.var.usuario))
  })

  r.get('/envios', async (c) => c.json((await destino.envios()).slice().reverse()))

  // ── Configuración del destino ERP ─────────────────────────────────────────

  r.get('/integracion/erp', async (c) => c.json(configErpPublica(await destino.configuracion())))

  r.put('/integracion/erp', async (c) => {
    const cambios = (await c.req.json().catch(() => null)) as Partial<ConfigDestinoErp> | null
    if (!cambios) throw new HTTPException(400, { message: 'Cuerpo inválido' })
    const actual = await destino.configuracion()
    const nueva = fusionarErp(actual, cambios)
    await destino.guardarConfiguracion(nueva)
    await bitacora.registrar({
      tipo: 'configuracion-integracion',
      usuarioId: c.var.usuario.id,
      dispositivo: 'web-admin',
      detalle: { destino: 'erp', urlBase: nueva.conexion.urlBase },
    })
    return c.json(configErpPublica(nueva))
  })

  /** "Cargar la API" del ERP para el mapeador de salida. */
  r.post('/integracion/erp/explorar', async (c) => {
    const contrato = await destino.leerContrato()
    const perfil = await perfiles.obtener(PERFIL_ERP)
    return c.json({
      contrato,
      perfil,
      ...(perfil?.huellaDestino
        ? { comparacion: compararEsquemas(perfil.esquemaDestino, contrato) }
        : {}),
      sugerencias: sugerirRelaciones(ESQUEMA_PAQUETE_COSECHA, contrato),
    })
  })

  return r
}

function resumenReporte(r: Reporte) {
  return {
    id: r.id,
    desde: r.desde,
    hasta: r.hasta,
    creado: r.creado,
    estado: r.estado,
    estadoEnvio: r.estadoEnvio,
    trabajadores: r.preplanilla.filas.length,
    jabas: r.preplanilla.totalJabas,
    kg: r.preplanilla.totalKg,
    monto: r.preplanilla.totalMonto,
    lineas: r.paquete.detalle.length,
    advertencias: r.advertencias,
  }
}

function fusionarErp(
  actual: ConfigDestinoErp,
  cambios: Partial<ConfigDestinoErp>,
): ConfigDestinoErp {
  const conexion = { ...actual.conexion, ...cambios.conexion }
  const auth = cambios.conexion?.autenticacion
  const previa = actual.conexion.autenticacion
  if (auth?.tipo === 'bearer' && previa.tipo === 'bearer' && auth.token.startsWith('••••')) {
    conexion.autenticacion = { ...auth, token: previa.token }
  }
  try {
    const url = new URL(conexion.urlBase)
    if (url.protocol !== 'http:' && url.protocol !== 'https:') throw new Error()
  } catch {
    throw new HTTPException(400, { message: 'urlBase debe ser una URL http o https' })
  }
  if (
    !Number.isInteger(conexion.reintentos) ||
    conexion.reintentos < 0 ||
    conexion.reintentos > 10
  ) {
    throw new HTTPException(400, { message: 'reintentos debe estar entre 0 y 10' })
  }
  return {
    conexion,
    rutaEsquema: cambios.rutaEsquema ?? actual.rutaEsquema,
    rutaEnvio: cambios.rutaEnvio ?? actual.rutaEnvio,
    cabeceraIdempotencia: cambios.cabeceraIdempotencia ?? actual.cabeceraIdempotencia,
  }
}
