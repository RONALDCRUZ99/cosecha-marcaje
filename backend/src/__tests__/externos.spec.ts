import { beforeEach, describe, expect, it } from 'vitest'
import { AlmacenMemoria } from '../almacen/almacen'
import { crearApp } from '../app'
import { leerConfig } from '../config'
import { generarDatosDemo } from '../datos/generador'
import { RepositorioDatos } from '../datos/repositorio'
import { validarParteCosecha } from '../externos/erp'
import type { PersonaPlanilla } from '../externos/planilla'
import type { Simulacion } from '../externos/simulacion'

const config = leerConfig({
  SECRETO_TOKEN: 'secreto-de-pruebas-con-mas-de-32-caracteres',
  LATENCIA_MIN_MS: '0',
  LATENCIA_MAX_MS: '0',
  PROBABILIDAD_ERROR: '0',
})
const reloj = () => new Date('2026-12-05T13:00:00Z')
const PLANILLA = { 'X-Api-Key': config.externos.planillaApiKey }
const ERP = { Authorization: `Bearer ${config.externos.erpApiKey}` }

/** Simulación determinista: registra las esperas y usa un azar fijo. */
function simulacionFija(azar = 0.5) {
  const esperas: number[] = []
  const simulacion: Simulacion = {
    azar: () => azar,
    esperar: async (ms) => {
      esperas.push(ms)
    },
  }
  return { simulacion, esperas }
}

async function crear(opciones: { config?: typeof config; azar?: number } = {}) {
  const almacen = new AlmacenMemoria()
  await new RepositorioDatos(almacen).reemplazarTodo(
    generarDatosDemo({ semilla: 2026, fechaFin: '2026-12-05' }),
  )
  const { simulacion, esperas } = simulacionFija(opciones.azar)
  const app = crearApp({ config: opciones.config ?? config, almacen, reloj, simulacion })
  return { app, esperas }
}

let app: Awaited<ReturnType<typeof crear>>['app']
beforeEach(async () => {
  app = (await crear()).app
})

// ── Planilla ─────────────────────────────────────────────────────────────────

describe('API de planilla simulada', () => {
  it('exige su propia clave en X-Api-Key', async () => {
    const sin = await app.request('/externo/planilla/v1/personal')
    expect(sin.status).toBe(401)
    expect(await sin.json()).toMatchObject({ codigo: 'NO_AUTORIZADO' })
    const mala = await app.request('/externo/planilla/v1/personal', {
      headers: { 'X-Api-Key': 'otra' },
    })
    expect(mala.status).toBe(401)
  })

  it('usa nombres de campo y códigos propios, distintos de los nuestros', async () => {
    const r = await app.request('/externo/planilla/v1/personal?tamanio=1', { headers: PLANILLA })
    const { Datos } = (await r.json()) as { Datos: PersonaPlanilla[] }
    const persona = Datos[0] as PersonaPlanilla
    expect(Object.keys(persona).sort()).toEqual(
      [
        'ApellidosNombres',
        'CodActividadHabitual',
        'CodPlanilla',
        'EstadoLaboral',
        'FechaIngreso',
        'IdCodigoTrabajador',
        'ModalidadPago',
        'NroDocumento',
        'TipoDocumento',
      ].sort(),
    )
    expect(persona.EstadoLaboral).toMatch(/^[ACV]$/)
    expect(persona.ModalidadPago).toMatch(/^(DESTAJO|JORNAL|MIXTO)$/)
    expect(persona.FechaIngreso).toMatch(/^\d{2}\/\d{2}\/\d{4}$/)
    expect(persona.ApellidosNombres).toBe(persona.ApellidosNombres.toUpperCase())
  })

  it('pagina el personal y trae también personal de otras labores (para filtrar)', async () => {
    const todas: PersonaPlanilla[] = []
    let pagina = 1
    let totalPaginas = 1
    do {
      const r = await app.request(`/externo/planilla/v1/personal?pagina=${pagina}&tamanio=20`, {
        headers: PLANILLA,
      })
      const cuerpo = (await r.json()) as {
        Datos: PersonaPlanilla[]
        Paginacion: { TotalPaginas: number; TotalRegistros: number }
      }
      todas.push(...cuerpo.Datos)
      totalPaginas = cuerpo.Paginacion.TotalPaginas
      expect(cuerpo.Paginacion.TotalRegistros).toBe(52)
      pagina++
    } while (pagina <= totalPaginas)

    expect(totalPaginas).toBe(3)
    expect(todas).toHaveLength(52)
    expect(new Set(todas.map((p) => p.NroDocumento)).size).toBe(52)
    const porActividad = (a: string) => todas.filter((p) => p.CodActividadHabitual === a).length
    expect(porActividad('ACT-COSECHA')).toBe(40)
    expect(porActividad('ACT-PODA') + porActividad('ACT-RIEGO')).toBe(12)
  })

  it('una página más allá del final viene vacía', async () => {
    const r = await app.request('/externo/planilla/v1/personal?pagina=99', { headers: PLANILLA })
    expect(((await r.json()) as { Datos: unknown[] }).Datos).toEqual([])
  })

  it('valida los parámetros de paginación', async () => {
    for (const q of ['pagina=0', 'pagina=abc', 'tamanio=101', 'tamanio=-1']) {
      const r = await app.request(`/externo/planilla/v1/personal?${q}`, { headers: PLANILLA })
      expect(r.status, q).toBe(400)
    }
  })

  it('expone los catálogos con sus propios nombres de campo', async () => {
    const lotes = (await (
      await app.request('/externo/planilla/v1/catalogos/lotes', { headers: PLANILLA })
    ).json()) as { Datos: { CodLote: string; CentrosCosto: string[] }[] }
    expect(lotes.Datos).toHaveLength(6)
    expect(lotes.Datos.find((l) => l.CodLote === 'L-102')?.CentrosCosto).toEqual([
      'CC-102',
      'CC-102-B',
    ])

    const planillas = (await (
      await app.request('/externo/planilla/v1/catalogos/tipos-planilla', { headers: PLANILLA })
    ).json()) as { Datos: { CodPlanilla: string }[] }
    expect(planillas.Datos.map((p) => p.CodPlanilla)).toEqual(['OBR', 'EVE', 'CON'])
  })

  it('404 con la lista de catálogos disponibles si el nombre no existe', async () => {
    const r = await app.request('/externo/planilla/v1/catalogos/inventado', { headers: PLANILLA })
    expect(r.status).toBe(404)
    expect(await r.json()).toMatchObject({ codigo: 'CATALOGO_INEXISTENTE' })
  })
})

// ── Simulación de red ────────────────────────────────────────────────────────

describe('simulación de red', () => {
  const conRed = leerConfig({
    LATENCIA_MIN_MS: '300',
    LATENCIA_MAX_MS: '800',
    PROBABILIDAD_ERROR: '0.05',
  })

  it('aplica una latencia dentro del rango configurado', async () => {
    const { app, esperas } = await crear({ config: conRed, azar: 0.5 })
    await app.request('/externo/planilla/v1/personal', { headers: PLANILLA })
    expect(esperas).toHaveLength(1)
    expect(esperas[0]).toBeGreaterThanOrEqual(300)
    expect(esperas[0]).toBeLessThanOrEqual(800)
  })

  it('a veces se cae con 503 y Retry-After, según la probabilidad', async () => {
    const { app } = await crear({ config: conRed, azar: 0.01 })
    const r = await app.request('/externo/planilla/v1/personal', { headers: PLANILLA })
    expect(r.status).toBe(503)
    expect(r.headers.get('Retry-After')).toBe('2')
    expect(await r.json()).toMatchObject({ codigo: 'SERVICIO_NO_DISPONIBLE' })
  })

  it('la cabecera X-Simular-Error fuerza la caída (para la demo)', async () => {
    const r = await app.request('/externo/planilla/v1/personal', {
      headers: { ...PLANILLA, 'X-Simular-Error': '503' },
    })
    expect(r.status).toBe(503)
  })
})

// ── ERP ──────────────────────────────────────────────────────────────────────

function parteValido(cambios: Record<string, unknown> = {}) {
  return {
    IdLoteEnvio: 'ENV-2026-12-05-001',
    FechaProceso: '2026-12-05',
    CodEmpresa: 'E1',
    Detalle: [
      {
        IdCodigoTrabajador: 'T001',
        Fecha: '2026-12-05',
        CodCentroCosto: 'CC-101',
        CodLabor: 'LAB-RECOLECCION',
        CantidadJabas: 42,
        HorasTrabajadas: 7.5,
        ImporteBruto: 50.4,
      },
    ],
    ...cambios,
  }
}

function enviar(cuerpo: unknown, clave: string | null = 'clave-1', cabeceras = {}) {
  return app.request('/externo/erp/v1/partes-cosecha', {
    method: 'POST',
    headers: {
      ...ERP,
      'Content-Type': 'application/json',
      ...(clave ? { 'Idempotency-Key': clave } : {}),
      ...cabeceras,
    },
    body: typeof cuerpo === 'string' ? cuerpo : JSON.stringify(cuerpo),
  })
}

describe('API del ERP simulada', () => {
  it('publica su contrato como JSON Schema, sin pedir clave', async () => {
    const r = await app.request('/externo/erp/v1/esquema')
    expect(r.status).toBe(200)
    const esquema = (await r.json()) as { required: string[]; title: string }
    expect(esquema.title).toBe('ParteCosecha')
    expect(esquema.required).toContain('Detalle')
  })

  it('exige Bearer con su propia clave', async () => {
    const r = await app.request('/externo/erp/v1/partes-cosecha', {
      method: 'POST',
      headers: { 'X-Api-Key': config.externos.planillaApiKey },
      body: '{}',
    })
    expect(r.status).toBe(401)
  })

  it('acepta un parte válido y devuelve un acuse', async () => {
    const r = await enviar(parteValido())
    expect(r.status).toBe(201)
    expect(await r.json()).toEqual({
      NumeroAcuse: 'ACU-000001',
      Estado: 'RECIBIDO',
      FechaRecepcion: '2026-12-05T13:00:00.000Z',
      Registros: 1,
      Duplicado: false,
    })
  })

  it('el mismo envío reintentado con la misma clave no se duplica', async () => {
    await enviar(parteValido())
    const reintento = await enviar(parteValido())
    expect(reintento.status).toBe(200)
    expect(await reintento.json()).toMatchObject({ NumeroAcuse: 'ACU-000001', Duplicado: true })

    const otro = await enviar(parteValido({ IdLoteEnvio: 'ENV-2' }), 'clave-2')
    expect(await otro.json()).toMatchObject({ NumeroAcuse: 'ACU-000002' })
  })

  it('rechaza reutilizar la clave con otro contenido (409)', async () => {
    await enviar(parteValido())
    const r = await enviar(parteValido({ CodEmpresa: 'OTRA' }))
    expect(r.status).toBe(409)
    expect(await r.json()).toMatchObject({ codigo: 'CLAVE_REUTILIZADA' })
  })

  it('exige Idempotency-Key y JSON válido', async () => {
    expect((await enviar(parteValido(), null)).status).toBe(400)
    const r = await enviar('{no es json')
    expect(r.status).toBe(400)
    expect(await r.json()).toMatchObject({ codigo: 'JSON_INVALIDO' })
  })

  it('rechaza con 422 y detalla cada campo que no cumple el contrato', async () => {
    const r = await enviar(
      parteValido({
        FechaProceso: '05/12/2026',
        Detalle: [
          {
            IdCodigoTrabajador: 'T001',
            Fecha: '2026-02-30',
            CodCentroCosto: '',
            CodLabor: 'LAB-RECOLECCION',
            CantidadJabas: 4.5,
            HorasTrabajadas: '7.5',
            ImporteBruto: 10.123,
            Extra: true,
          },
        ],
      }),
    )
    expect(r.status).toBe(422)
    const { errores } = (await r.json()) as { errores: { campo: string }[] }
    expect(errores.map((e) => e.campo).sort()).toEqual(
      [
        'FechaProceso',
        'Detalle[0].Extra',
        'Detalle[0].Fecha',
        'Detalle[0].CodCentroCosto',
        'Detalle[0].CantidadJabas',
        'Detalle[0].HorasTrabajadas',
        'Detalle[0].ImporteBruto',
      ].sort(),
    )
  })

  it('un envío rechazado no consume la clave de idempotencia', async () => {
    await enviar(parteValido({ Detalle: [] }))
    const r = await enviar(parteValido())
    expect(r.status).toBe(201)
  })

  it('consulta un acuse con su contenido', async () => {
    await enviar(parteValido())
    const r = await app.request('/externo/erp/v1/partes-cosecha/ACU-000001', { headers: ERP })
    expect(await r.json()).toMatchObject({
      NumeroAcuse: 'ACU-000001',
      Contenido: { IdLoteEnvio: 'ENV-2026-12-05-001' },
    })
    const no = await app.request('/externo/erp/v1/partes-cosecha/ACU-999', { headers: ERP })
    expect(no.status).toBe(404)
  })

  it('puede caerse a propósito; el reintento posterior funciona', async () => {
    const caida = await enviar(parteValido(), 'clave-1', { 'X-Simular-Error': '503' })
    expect(caida.status).toBe(503)
    expect((await enviar(parteValido())).status).toBe(201)
  })
})

describe('validación del contrato del ERP', () => {
  it('acepta decimales con dos cifras aunque su representación binaria sea inexacta', () => {
    const cuerpo = parteValido()
    ;(cuerpo.Detalle[0] as { ImporteBruto: number }).ImporteBruto = 0.1 + 0.2
    expect(validarParteCosecha(cuerpo)).toEqual([])
  })

  it('rechaza lo que no es un objeto', () => {
    expect(validarParteCosecha([])).toEqual([{ campo: '', mensaje: 'Se esperaba un objeto' }])
    expect(validarParteCosecha(null)).toHaveLength(1)
  })
})
