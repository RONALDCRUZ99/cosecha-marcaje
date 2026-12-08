import type { Jaba } from '@compartido/tipos'
import { beforeEach, describe, expect, it } from 'vitest'
import { AlmacenMemoria } from '../almacen/almacen'
import { crearApp } from '../app'
import { leerConfig } from '../config'
import { generarDatosDemo } from '../datos/generador'
import { RepositorioDatos } from '../datos/repositorio'
import type { EnvioErp } from '../integracion/destinoErp'
import type { JabaEntrante, ResultadoLote } from '../registro/registro'

const config = leerConfig({
  SECRETO_TOKEN: 'secreto-de-pruebas-con-mas-de-32-caracteres',
  LATENCIA_MIN_MS: '0',
  LATENCIA_MAX_MS: '0',
  PROBABILIDAD_ERROR: '0',
})
const reloj = () => new Date('2026-12-05T13:00:00Z')

type App = ReturnType<typeof crearApp>
/** Permite interceptar las llamadas de nuestro backend a las APIs externas. */
type Interceptor = (
  url: string,
  init: RequestInit | undefined,
  real: () => Response | Promise<Response>,
) => Promise<Response>

let app: App
let almacen: AlmacenMemoria
let interceptar: Interceptor | undefined
const tokens = new Map<string, string>()

beforeEach(async () => {
  interceptar = undefined
  tokens.clear()
  almacen = new AlmacenMemoria()
  await new RepositorioDatos(almacen).reemplazarTodo(
    generarDatosDemo({ semilla: 2026, fechaFin: '2026-12-05' }),
  )
  app = crearApp({
    config,
    almacen,
    reloj,
    simulacion: { esperar: async () => {}, azar: () => 0.5 },
    http: {
      esperar: async () => {},
      fetch: async (entrada, init) => {
        const url = String(entrada)
        const real = () => app.request(url, init)
        return interceptar ? interceptar(url, init, real) : real()
      },
    },
  })
})

async function token(usuario: string) {
  if (!tokens.has(usuario)) {
    const r = await app.request('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ usuario, clave: 'demo2026' }),
    })
    tokens.set(usuario, ((await r.json()) as { token: string }).token)
  }
  return tokens.get(usuario) as string
}

async function llamar(metodo: string, ruta: string, cuerpo?: unknown, usuario = 'admin.demo') {
  return app.request(ruta, {
    method: metodo,
    headers: {
      Authorization: `Bearer ${await token(usuario)}`,
      'Content-Type': 'application/json',
    },
    ...(cuerpo !== undefined ? { body: JSON.stringify(cuerpo) } : {}),
  })
}

async function json<T>(r: Response | Promise<Response>): Promise<T> {
  return (await (await r).json()) as T
}

const datos = () => new RepositorioDatos(almacen)

async function trabajadorActivo(i = 0): Promise<string> {
  const lista = await datos().trabajadores()
  return (lista.filter((t) => t.estado === 'activo')[i] as { id: string }).id
}

async function trabajadorNoActivo(): Promise<string> {
  const lista = await datos().trabajadores()
  return (lista.find((t) => t.estado !== 'activo') as { id: string }).id
}

function jaba(parcial: Partial<JabaEntrante> & Pick<JabaEntrante, 'id' | 'sku' | 'trabajadorId'>) {
  return {
    fecha: '2026-12-06',
    fechaHora: '2026-12-06T08:15:00',
    fundoId: 'F1',
    loteId: 'L-101',
    centroCostoId: 'CC-101',
    actividadId: 'ACT-COSECHA',
    laborId: 'LAB-RECOLECCION',
    origen: 'qr' as const,
    ...parcial,
  }
}

function enviarLote(lote: unknown, usuario = 'campo.demo') {
  return llamar('POST', '/api/campo/lotes', lote, usuario)
}

describe('configuración para el dispositivo de campo', () => {
  it('entrega patrones de lectura, meta y fecha del servidor al usuario de campo', async () => {
    const r = await llamar('GET', '/api/campo/configuracion', undefined, 'campo.demo')
    expect(r.status).toBe(200)
    const c = await json<{
      lectura: { patronSku: string; patronTrabajador: string }
      metaJabasDia: number
      fechaServidor: string
    }>(r)
    expect(c.lectura.patronSku).toBeTruthy()
    expect(c.metaJabasDia).toBe(35)
    expect(Number.isNaN(Date.parse(c.fechaServidor))).toBe(false)
  })
})

// ── Recepción desde campo ────────────────────────────────────────────────────

describe('recepción de lotes desde los dispositivos', () => {
  it('registra jabas, horas y parte; el usuario sale de la sesión, no del dispositivo', async () => {
    const t = await trabajadorActivo()
    const r = await enviarLote({
      idLote: 'lote-1',
      dispositivo: 'pda-07',
      jabas: [
        jaba({ id: 'a1', sku: 'J-900001', trabajadorId: t }),
        jaba({ id: 'a2', sku: 'J-900002', trabajadorId: t }),
      ],
      horas: [{ trabajadorId: t, fecha: '2026-12-06', minutos: 480 }],
      partes: [
        {
          fecha: '2026-12-06',
          loteId: 'L-101',
          centroCostoId: 'CC-101',
          personas: 1,
          jabasEstimadas: 2,
        },
      ],
    })
    expect(r.status).toBe(200)
    expect(await json<ResultadoLote>(r)).toMatchObject({
      duplicado: false,
      aceptadas: { jabas: 2, horas: 1, partes: 1 },
      rechazos: [],
    })
    const guardada = (await datos().jabas()).find((j) => j.id === 'a1') as Jaba
    expect(guardada).toMatchObject({ usuarioId: 'U-CAMPO', dispositivo: 'pda-07', anulada: false })
    const parte = (await datos().partes()).find((p) => p.fecha === '2026-12-06')
    expect(parte?.encargadoId).toBe('U-CAMPO')
  })

  it('el mismo lote reenviado no duplica nada', async () => {
    const t = await trabajadorActivo()
    const lote = {
      idLote: 'lote-1',
      dispositivo: 'apk',
      jabas: [jaba({ id: 'a1', sku: 'J-900001', trabajadorId: t })],
    }
    await enviarLote(lote)
    const total = (await datos().jabas()).length
    const r = await json<ResultadoLote>(enviarLote(lote))
    expect(r.duplicado).toBe(true)
    expect((await datos().jabas()).length).toBe(total)
  })

  it('rechaza reutilizar un idLote con otro contenido (409)', async () => {
    const t = await trabajadorActivo()
    await enviarLote({
      idLote: 'x',
      dispositivo: 'apk',
      jabas: [jaba({ id: 'a1', sku: 'J-900001', trabajadorId: t })],
    })
    const r = await enviarLote({ idLote: 'x', dispositivo: 'apk', jabas: [] })
    expect(r.status).toBe(409)
  })

  it('una jaba ya recibida en otro lote cuenta como repetida, no como error', async () => {
    const t = await trabajadorActivo()
    const j = jaba({ id: 'a1', sku: 'J-900001', trabajadorId: t })
    await enviarLote({ idLote: 'l1', dispositivo: 'apk', jabas: [j] })
    const r = await json<ResultadoLote>(
      enviarLote({ idLote: 'l2', dispositivo: 'apk', jabas: [j] }),
    )
    expect(r).toMatchObject({ repetidas: 1, rechazos: [], aceptadas: { jabas: 0 } })
  })

  it('valida todo de nuevo en el servidor y explica cada rechazo', async () => {
    const t = await trabajadorActivo()
    const r = await json<ResultadoLote>(
      enviarLote({
        idLote: 'l1',
        dispositivo: 'apk',
        jabas: [
          jaba({ id: 'b1', sku: 'XX-1', trabajadorId: t }),
          jaba({ id: 'b2', sku: 'J-000001', trabajadorId: t }), // ya existe en los datos
          jaba({ id: 'b3', sku: 'J-900003', trabajadorId: await trabajadorNoActivo() }),
          jaba({ id: 'b4', sku: 'J-900004', trabajadorId: t, centroCostoId: 'CC-201' }),
          jaba({ id: 'b5', sku: 'J-900005', trabajadorId: t, laborId: 'LAB-PODA-FORMACION' }),
          jaba({
            id: 'b6',
            sku: 'J-900006',
            trabajadorId: t,
            actividadId: 'ACT-PODA',
            laborId: 'LAB-PODA-FORMACION',
          }),
          jaba({
            id: 'b7',
            sku: 'J-900007',
            trabajadorId: t,
            fecha: '2026-02-30',
            fechaHora: '2026-02-30T08:00:00',
          }),
          jaba({ id: 'b8', sku: 'J-900008', trabajadorId: 'NADIE' }),
          jaba({ id: 'b9', sku: 'J-900009', trabajadorId: t, fundoId: 'F2' }),
        ],
        horas: [{ trabajadorId: t, fecha: '2026-12-06', minutos: 2000 }],
      }),
    )
    expect(Object.fromEntries(r.rechazos.map((x) => [x.id, x.motivo]))).toEqual({
      b1: 'sku-formato-invalido',
      b2: 'sku-ya-registrado',
      b3: 'trabajador-no-activo',
      b4: 'centro-de-costo-no-pertenece-al-lote',
      b5: 'labor-no-pertenece-a-la-actividad',
      b6: 'actividad-no-habilitada',
      b7: 'fecha-invalida',
      b8: 'trabajador-no-encontrado',
      b9: 'lote-no-pertenece-al-fundo',
      [`${t}|2026-12-06`]: 'minutos-invalidos',
    })
    expect(r.aceptadas.jabas).toBe(0)
  })

  it('las horas del mismo día se reemplazan con la última versión', async () => {
    const t = await trabajadorActivo()
    await enviarLote({
      idLote: 'l1',
      dispositivo: 'apk',
      horas: [{ trabajadorId: t, fecha: '2026-12-06', minutos: 300 }],
    })
    await enviarLote({
      idLote: 'l2',
      dispositivo: 'apk',
      horas: [{ trabajadorId: t, fecha: '2026-12-06', minutos: 480 }],
    })
    const horas = (await datos().horas()).filter(
      (h) => h.trabajadorId === t && h.fecha === '2026-12-06',
    )
    expect(horas).toEqual([{ trabajadorId: t, fecha: '2026-12-06', minutos: 480 }])
  })

  it('los eventos de lectura del dispositivo van a la bitácora', async () => {
    const r = await json<ResultadoLote>(
      enviarLote({
        idLote: 'l1',
        dispositivo: 'pda-07',
        eventos: [
          {
            tipo: 'lectura-rechazada',
            fechaHora: '2026-12-06T08:00:00',
            detalle: { motivo: 'sku-de-otro-trabajador' },
          },
          { tipo: 'datos-restaurados', fechaHora: '2026-12-06T08:00:00', detalle: {} },
        ],
      }),
    )
    expect(r.aceptadas.eventos).toBe(1)
    expect(r.rechazos).toEqual([
      { tipo: 'evento', id: 'datos-restaurados', motivo: 'tipo-de-evento-no-permitido' },
    ])
    const eventos = await json<{ tipo: string; dispositivo: string }[]>(
      llamar('GET', '/api/admin/bitacora'),
    )
    expect(eventos.find((e) => e.tipo === 'lectura-rechazada')?.dispositivo).toBe('pda-07')
  })

  it('valida la forma del lote y exige sesión', async () => {
    expect((await enviarLote({ dispositivo: 'apk' })).status).toBe(400)
    expect((await enviarLote({ idLote: 'l', dispositivo: 'apk', jabas: 'no' })).status).toBe(400)
    const sinSesion = await app.request('/api/campo/lotes', { method: 'POST', body: '{}' })
    expect(sinSesion.status).toBe(401)
  })
})

describe('anulación de jabas', () => {
  async function registrar(usuario: string, id: string, sku: string) {
    const t = await trabajadorActivo()
    await enviarLote(
      { idLote: `l-${id}`, dispositivo: 'apk', jabas: [jaba({ id, sku, trabajadorId: t })] },
      usuario,
    )
  }

  it('campo anula sus propias jabas, siempre con motivo', async () => {
    await registrar('campo.demo', 'a1', 'J-900001')
    const sinMotivo = await json<ResultadoLote>(
      enviarLote({ idLote: 'n1', dispositivo: 'apk', anulaciones: [{ jabaId: 'a1', motivo: '' }] }),
    )
    expect(sinMotivo.rechazos[0]?.motivo).toBe('falta-motivo')
    const ok = await json<ResultadoLote>(
      enviarLote({
        idLote: 'n2',
        dispositivo: 'apk',
        anulaciones: [{ jabaId: 'a1', motivo: 'Lectura doble' }],
      }),
    )
    expect(ok.aceptadas.anulaciones).toBe(1)
    expect((await datos().jabas()).find((j) => j.id === 'a1')).toMatchObject({
      anulada: true,
      motivoAnulacion: 'Lectura doble',
    })
  })

  it('campo no anula jabas de otro usuario; el administrador sí', async () => {
    await registrar('admin.demo', 'a1', 'J-900001')
    const r = await json<ResultadoLote>(
      enviarLote({
        idLote: 'n1',
        dispositivo: 'apk',
        anulaciones: [{ jabaId: 'a1', motivo: 'error' }],
      }),
    )
    expect(r.rechazos[0]?.motivo).toBe('jaba-de-otro-usuario')

    const admin = await llamar('POST', '/api/admin/jabas/a1/anular', { motivo: 'Corrección' })
    expect(admin.status).toBe(200)
    expect(await json<Jaba>(admin)).toMatchObject({ anulada: true })
    const otra = await llamar('POST', '/api/admin/jabas/a1/anular', { motivo: 'Otra vez' })
    expect(otra.status).toBe(409)
  })
})

// ── Conciliación, pre-planilla y reportes ────────────────────────────────────

describe('conciliación y pre-planilla', () => {
  it('concilia el día con nombres de lote y lotes a revisar', async () => {
    const filas = await json<{ loteNombre: string; estado: string; fecha: string }[]>(
      llamar('GET', '/api/admin/conciliacion?desde=2026-11-30&hasta=2026-12-05'),
    )
    expect(filas.length).toBeGreaterThan(10)
    expect(filas[0]?.loteNombre).toMatch(/^Lote /)
    expect(filas.some((f) => f.estado === 'revisar')).toBe(true)
  })

  it('arma la pre-planilla del rango', async () => {
    const pre = await json<{ filas: unknown[]; totalMonto: number }>(
      llamar('GET', '/api/admin/preplanilla?desde=2026-12-05'),
    )
    expect(pre.filas.length).toBeGreaterThan(20)
    expect(pre.totalMonto).toBeGreaterThan(0)
  })

  it('valida el rango de fechas', async () => {
    expect((await llamar('GET', '/api/admin/preplanilla?desde=05/12/2026')).status).toBe(400)
    expect(
      (await llamar('GET', '/api/admin/preplanilla?desde=2026-12-05&hasta=2026-12-01')).status,
    ).toBe(400)
    expect(
      (await llamar('GET', '/api/admin/preplanilla?desde=2026-01-01&hasta=2026-12-01')).status,
    ).toBe(400)
  })
})

interface ReporteCreado {
  id: string
  estadoEnvio: string
  advertencias: string[]
  paquete: { detalle: unknown[] }
}

function crearReporte(desde: string, hasta = desde) {
  return llamar('POST', '/api/admin/reportes', { desde, hasta })
}

describe('enviar a reporte', () => {
  it('crea una foto del período con paquete y advertencias', async () => {
    const r = await crearReporte('2026-12-05')
    expect(r.status).toBe(201)
    const reporte = await json<ReporteCreado>(r)
    expect(reporte.id).toBe('REP-000001')
    expect(reporte.estadoEnvio).toBe('pendiente')
    expect(reporte.paquete.detalle.length).toBeGreaterThan(20)
    const lista = await json<{ id: string; lineas: number }[]>(llamar('GET', '/api/admin/reportes'))
    expect(lista[0]).toMatchObject({ id: 'REP-000001' })
  })

  it('no permite dos reportes vigentes que se crucen; anulado, sí', async () => {
    await crearReporte('2026-12-04', '2026-12-05')
    expect((await crearReporte('2026-12-05')).status).toBe(409)
    await llamar('POST', '/api/admin/reportes/REP-000001/anular')
    expect((await crearReporte('2026-12-05')).status).toBe(201)
  })

  it('no crea reportes vacíos', async () => {
    expect((await crearReporte('2026-10-01')).status).toBe(400)
  })
})

// ── Envío al ERP ─────────────────────────────────────────────────────────────

async function enviar(id = 'REP-000001') {
  const r = await llamar('POST', `/api/admin/reportes/${id}/enviar`)
  return { status: r.status, envio: (await r.json()) as EnvioErp }
}

async function recibidosPorElErp(): Promise<number> {
  const recibidos = await almacen.leer<unknown[]>('externo-erp-recibidos', () => [])
  return recibidos.length
}

const esEnvio = (url: string, init?: RequestInit) =>
  url.includes('/partes-cosecha') && init?.method === 'POST'

describe('envío al ERP', () => {
  it('calibra el perfil con el contrato del ERP, mapea y envía', async () => {
    await crearReporte('2026-12-05')
    const { status, envio } = await enviar()
    expect(status).toBe(200)
    expect(envio).toMatchObject({ estado: 'enviado', errores: [], intentos: 1 })
    expect(envio.respuesta).toMatchObject({ NumeroAcuse: 'ACU-000001', Duplicado: false })
    expect(await recibidosPorElErp()).toBe(1)

    const reporte = await json<ReporteCreado>(llamar('GET', '/api/admin/reportes/REP-000001'))
    expect(reporte.estadoEnvio).toBe('enviado')

    const perfil = await json<{ perfil: { huellaDestino: string } }>(
      llamar('GET', '/api/admin/integracion/perfiles/erp-parte-cosecha'),
    )
    expect(perfil.perfil.huellaDestino).toMatch(/^[0-9a-f]{16}$/)

    // Lo que llegó al ERP tiene sus nombres y tipos (horas y soles con decimales).
    const recibido = (
      await almacen.leer<{ cuerpo: { Detalle: Record<string, unknown>[] } }[]>(
        'externo-erp-recibidos',
        () => [],
      )
    )[0]
    const linea = recibido?.cuerpo.Detalle[0] as Record<string, unknown>
    expect(Object.keys(linea).sort()).toEqual(
      [
        'CantidadJabas',
        'CodCentroCosto',
        'CodLabor',
        'Fecha',
        'HorasTrabajadas',
        'IdCodigoTrabajador',
        'ImporteBruto',
      ].sort(),
    )
    expect(Number.isInteger(linea.CantidadJabas)).toBe(true)

    expect((await enviar()).status).toBe(409) // ya enviado
  })

  it('si el ERP recibió pero la respuesta se perdió, el reintento no duplica', async () => {
    await crearReporte('2026-12-05')
    let perdida = true
    interceptar = async (url, init, real) => {
      const respuesta = await real()
      if (esEnvio(url, init) && perdida) {
        perdida = false
        return new Response('', { status: 503 }) // el ERP sí lo guardó
      }
      return respuesta
    }
    const { envio } = await enviar()
    expect(envio.estado).toBe('enviado')
    expect(envio.intentos).toBe(2)
    expect(envio.respuesta).toMatchObject({ Duplicado: true })
    expect(await recibidosPorElErp()).toBe(1)
  })

  it('si el ERP está caído queda en error; al reintentar usa la misma clave', async () => {
    await crearReporte('2026-12-05')
    interceptar = async (url, init, real) =>
      esEnvio(url, init) ? new Response('', { status: 503 }) : real()
    const primero = await enviar()
    expect(primero.envio).toMatchObject({ estado: 'error', intentos: 4 })
    expect(primero.envio.mensaje).toContain('puede reintentar')

    interceptar = undefined
    const segundo = await enviar()
    expect(segundo.envio).toMatchObject({ estado: 'enviado', envios: 2 })
    expect(segundo.envio.claveIdempotencia).toBe(primero.envio.claveIdempotencia)
    expect(await recibidosPorElErp()).toBe(1)
  })

  it('si el ERP rechaza (422), guarda los errores por campo y no reintenta', async () => {
    await crearReporte('2026-12-05')
    let llamadas = 0
    interceptar = async (url, init, real) => {
      if (!esEnvio(url, init)) return real()
      llamadas++
      return new Response(
        JSON.stringify({
          codigo: 'VALIDACION',
          errores: [{ campo: 'Detalle[0].CodLabor', mensaje: 'Labor cerrada' }],
        }),
        { status: 422 },
      )
    }
    const { envio } = await enviar()
    expect(llamadas).toBe(1)
    expect(envio).toMatchObject({
      estado: 'rechazado',
      errores: [{ campo: 'Detalle[0].CodLabor', mensaje: 'Labor cerrada' }],
    })
  })

  it('si el contrato del ERP cambia en un campo usado, no envía y pide revisar', async () => {
    await crearReporte('2026-12-05')
    await enviar() // calibra
    await crearReporte('2026-12-04')
    interceptar = async (url, init, real) => {
      const r = await real()
      if (!url.endsWith('/esquema')) return r
      const esquema = (await r.json()) as {
        properties: {
          Detalle: { items: { properties: Record<string, unknown>; required: string[] } }
        }
      }
      const items = esquema.properties.Detalle.items
      items.properties.Cantidad = items.properties.CantidadJabas
      delete items.properties.CantidadJabas
      items.required = items.required.map((c) => (c === 'CantidadJabas' ? 'Cantidad' : c))
      return new Response(JSON.stringify(esquema))
    }
    const { envio } = await enviar('REP-000002')
    expect(envio.estado).toBe('requiere-revision')
    expect(envio.errores.map((e) => e.campo).sort()).toEqual([
      'Detalle[].Cantidad',
      'Detalle[].CantidadJabas',
    ])
    expect(await recibidosPorElErp()).toBe(1) // solo el primero
  })

  it('un día enviado al ERP queda cerrado: no se anulan sus jabas ni el reporte', async () => {
    await crearReporte('2026-12-05')
    await enviar()
    const jabaDelDia = (await datos().jabas()).find(
      (j) => j.fecha === '2026-12-05' && !j.anulada,
    ) as Jaba
    const r = await json<ResultadoLote>(
      enviarLote({
        idLote: 'n1',
        dispositivo: 'apk',
        anulaciones: [{ jabaId: jabaDelDia.id, motivo: 'tarde' }],
      }),
    )
    expect(r.rechazos[0]?.motivo).toBe('dia-ya-enviado-al-erp')
    expect((await llamar('POST', '/api/admin/reportes/REP-000001/anular')).status).toBe(409)
  })

  it('el historial de envíos y la bitácora lo registran', async () => {
    await crearReporte('2026-12-05')
    await enviar()
    const envios = await json<EnvioErp[]>(llamar('GET', '/api/admin/envios'))
    expect(envios[0]).toMatchObject({ reporteId: 'REP-000001', estado: 'enviado' })
    const eventos = await json<{ tipo: string }[]>(llamar('GET', '/api/admin/bitacora'))
    expect(eventos.map((e) => e.tipo)).toEqual(
      expect.arrayContaining(['reporte-creado', 'envio-erp']),
    )
  })

  it('el mapeador de salida puede leer el contrato y sugerir relaciones', async () => {
    const r = await json<{ sugerencias: { origen: string; destino: string }[] }>(
      llamar('POST', '/api/admin/integracion/erp/explorar'),
    )
    const mapa = Object.fromEntries(r.sugerencias.map((s) => [s.destino, s.origen]))
    expect(mapa['Detalle[].CantidadJabas']).toBe('detalle[].jabas')
    expect(mapa['Detalle[].IdCodigoTrabajador']).toBe('detalle[].trabajadorId')
    expect(mapa.FechaProceso).toBe('fecha')
  })

  it('la configuración del ERP oculta el token', async () => {
    const c = await json<{ conexion: { autenticacion: { token: string } } }>(
      llamar('GET', '/api/admin/integracion/erp'),
    )
    expect(c.conexion.autenticacion.token).toBe('••••lave')
  })

  it('el usuario de campo no accede a reportes ni envíos', async () => {
    expect((await llamar('GET', '/api/admin/reportes', undefined, 'campo.demo')).status).toBe(403)
  })
})
