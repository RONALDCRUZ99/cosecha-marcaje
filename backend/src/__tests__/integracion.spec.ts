import type { Relacion } from '@compartido/mapeo/tipos'
import type { Trabajador } from '@compartido/tipos'
import { beforeEach, describe, expect, it } from 'vitest'
import { AlmacenMemoria } from '../almacen/almacen'
import { crearApp } from '../app'
import { leerConfig } from '../config'
import { generarDatosDemo } from '../datos/generador'
import { RepositorioDatos } from '../datos/repositorio'
import {
  descargarRegistros,
  ErrorIntegracion,
  type ConexionApi,
  type DependenciasHttp,
} from '../integracion/clienteHttp'
import type { ResultadoSincronizacion } from '../integracion/fuentePlanilla'

const config = leerConfig({
  SECRETO_TOKEN: 'secreto-de-pruebas-con-mas-de-32-caracteres',
  LATENCIA_MIN_MS: '0',
  LATENCIA_MAX_MS: '0',
  PROBABILIDAD_ERROR: '0',
})
const reloj = () => new Date('2026-12-05T13:00:00Z')
const sinEspera = { esperar: async () => {}, azar: () => 0.5 }

type App = ReturnType<typeof crearApp>
/** Permite alterar las respuestas de la API externa para simular que "cambió". */
type Alterador = (url: string, cuerpo: unknown) => unknown

let app: App
let alterar: Alterador | undefined
let caida = false
let llamadas = 0

beforeEach(async () => {
  alterar = undefined
  caida = false
  llamadas = 0
  const almacen = new AlmacenMemoria()
  await new RepositorioDatos(almacen).reemplazarTodo(
    generarDatosDemo({ semilla: 2026, fechaFin: '2026-12-05' }),
  )
  const http: DependenciasHttp = {
    esperar: async () => {},
    // Nuestro backend llama a la API externa por HTTP; en pruebas, al mismo app en memoria.
    fetch: async (entrada, init) => {
      llamadas++
      if (caida) return new Response('{"codigo":"CAIDA"}', { status: 503 })
      const url = String(entrada)
      const respuesta = await app.request(url, init)
      if (!alterar || !respuesta.ok) return respuesta
      const cuerpo = alterar(url, await respuesta.json())
      return new Response(JSON.stringify(cuerpo), { status: respuesta.status })
    },
  }
  app = crearApp({ config, almacen, reloj, simulacion: sinEspera, http })
})

async function token(usuario = 'admin.demo') {
  const r = await app.request('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ usuario, clave: 'demo2026' }),
  })
  return ((await r.json()) as { token: string }).token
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

async function sincronizar(): Promise<ResultadoSincronizacion> {
  const r = await llamar('POST', '/api/admin/integracion/planilla/sincronizar')
  expect(r.status).toBe(200)
  return (await r.json()) as ResultadoSincronizacion
}

async function trabajadores(): Promise<Trabajador[]> {
  return (await (await llamar('GET', '/api/trabajadores')).json()) as Trabajador[]
}

/** Renombra un campo en cada persona del recurso `personal`. */
function renombrarEnPersonal(de: string, a: string): Alterador {
  return (url, cuerpo) => {
    if (!url.includes('/personal')) return cuerpo
    const c = cuerpo as { Datos: Record<string, unknown>[] }
    return {
      ...c,
      Datos: c.Datos.map(({ [de]: valor, ...resto }) => ({ ...resto, [a]: valor })),
    }
  }
}

// ── Cliente HTTP ─────────────────────────────────────────────────────────────

describe('cliente HTTP configurable', () => {
  const conexion: ConexionApi = {
    urlBase: 'http://api.ejemplo/v1/',
    autenticacion: { tipo: 'bearer', token: 'tkn' },
    rutaDatos: 'items',
    paginacion: {
      parametroPagina: 'page',
      parametroTamanio: 'size',
      tamanio: 2,
      rutaTotalPaginas: 'meta.pages',
    },
    tiempoMaxMs: 1000,
    reintentos: 2,
  }

  function servidor(respuestas: (Response | (() => Response))[]) {
    const pedidos: { url: string; auth: string | null }[] = []
    const esperas: number[] = []
    let i = 0
    const deps: DependenciasHttp = {
      fetch: async (url, init) => {
        pedidos.push({
          url: String(url),
          auth: new Headers(init?.headers).get('Authorization'),
        })
        const r = respuestas[Math.min(i++, respuestas.length - 1)] as Response | (() => Response)
        return typeof r === 'function' ? r() : r.clone()
      },
      esperar: async (ms) => {
        esperas.push(ms)
      },
    }
    return { deps, pedidos, esperas }
  }

  const pagina = (items: unknown[], pages: number) =>
    new Response(JSON.stringify({ items, meta: { pages } }))

  it('recorre todas las páginas con los parámetros y la autenticación configurados', async () => {
    const { deps, pedidos } = servidor([pagina([1, 2], 2), pagina([3], 2)])
    const r = await descargarRegistros(conexion, '/personas', { paginado: true }, deps)
    expect(r).toEqual({ registros: [1, 2, 3], paginas: 2, intentos: 2 })
    expect(pedidos.map((p) => p.url)).toEqual([
      'http://api.ejemplo/v1/personas?page=1&size=2',
      'http://api.ejemplo/v1/personas?page=2&size=2',
    ])
    expect(pedidos[0]?.auth).toBe('Bearer tkn')
  })

  it('reintenta ante caídas respetando Retry-After y luego continúa', async () => {
    const { deps, esperas } = servidor([
      new Response('caído', { status: 503, headers: { 'Retry-After': '2' } }),
      new Response('caído', { status: 500 }),
      pagina([1], 1),
    ])
    const r = await descargarRegistros(conexion, 'x', { paginado: true }, deps)
    expect(r.intentos).toBe(3)
    expect(esperas).toEqual([2000, 800]) // Retry-After 2 s, luego espera creciente
  })

  it('no reintenta errores del cliente (401) y explica el motivo', async () => {
    const { deps, pedidos } = servidor([new Response('{"mensaje":"no"}', { status: 401 })])
    await expect(descargarRegistros(conexion, 'x', { paginado: false }, deps)).rejects.toThrow(
      'La API respondió 401',
    )
    expect(pedidos).toHaveLength(1)
  })

  it('se rinde después de los reintentos configurados', async () => {
    const { deps, pedidos } = servidor([new Response('', { status: 503 })])
    const error = await descargarRegistros(conexion, 'x', { paginado: false }, deps).catch((e) => e)
    expect(error).toBeInstanceOf(ErrorIntegracion)
    expect(error.message).toContain('Sin respuesta después de 3 intentos')
    expect(pedidos).toHaveLength(3)
  })

  it('avisa si la respuesta no trae la lista donde se configuró', async () => {
    const { deps } = servidor([new Response(JSON.stringify({ otra: [] }))])
    await expect(descargarRegistros(conexion, 'x', { paginado: false }, deps)).rejects.toThrow(
      'no trae una lista en "items"',
    )
  })
})

// ── Sincronización ───────────────────────────────────────────────────────────

describe('sincronizar la planilla', () => {
  it('la primera vez calibra los perfiles, homologa, filtra a cosecha y guarda', async () => {
    const resultado = await sincronizar()
    expect(resultado.estado).toBe('ok')
    expect(resultado.trabajadores).toEqual({ homologados: 52, filtrados: 12, guardados: 40 })
    expect(resultado.recursos.every((r) => r.esquema === 'calibrado')).toBe(true)
    expect(resultado.recursos.find((r) => r.destino === 'trabajadores')).toMatchObject({
      recibidos: 52,
      aceptados: 52,
      paginas: 2,
    })

    const lista = await trabajadores()
    expect(lista).toHaveLength(40)
    const t = lista.find((x) => x.id === 'T001') as Trabajador
    expect(t.estado).toMatch(/^(activo|cesado|vacaciones)$/)
    expect(t.tipoPago).toMatch(/^(destajo|jornal|mixto)$/)
    expect(t.fechaIngreso).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    expect(['OBR', 'EVE', 'CON']).toContain(t.tipoPlanillaId)
    expect(lista.every((x) => x.actividadHabitualId === 'ACT-COSECHA')).toBe(true)

    const catalogos = (await (await llamar('GET', '/api/catalogos')).json()) as {
      actividades: { id: string; habilitada: boolean }[]
      lotes: { id: string; centroCostoIds: string[] }[]
      empresa: { nombre: string }
    }
    expect(catalogos.actividades.filter((a) => a.habilitada).map((a) => a.id)).toEqual([
      'ACT-COSECHA',
    ])
    expect(catalogos.lotes.find((l) => l.id === 'L-102')?.centroCostoIds).toHaveLength(2)
    expect(catalogos.empresa.nombre).toBe('Agrícola Demo S.A.C.') // se conserva

    const perfiles = (await (await llamar('GET', '/api/admin/integracion/perfiles')).json()) as {
      calibrado: boolean
      direccion: string
    }[]
    const entrada = perfiles.filter((p) => p.direccion === 'entrada')
    expect(entrada).toHaveLength(7)
    expect(entrada.every((p) => p.calibrado)).toBe(true)
    // El de salida al ERP se calibra en el primer envío.
    expect(perfiles.filter((p) => p.direccion === 'salida')).toHaveLength(1)
  })

  it('la segunda vez no encuentra cambios', async () => {
    await sincronizar()
    const segunda = await sincronizar()
    expect(segunda.estado).toBe('ok')
    expect(segunda.recursos.every((r) => r.esquema === 'sin-cambios')).toBe(true)
  })

  it('si la API cambia un campo que el mapeo usa, no toca nada y pide revisar', async () => {
    await sincronizar()
    const antes = await trabajadores()

    alterar = renombrarEnPersonal('NroDocumento', 'NumeroDocumento')
    const r = await sincronizar()
    expect(r.estado).toBe('requiere-revision')
    const personal = r.recursos.find((x) => x.destino === 'trabajadores')
    expect(personal?.relacionesAfectadas).toEqual(['identificador'])
    expect(personal?.cambios).toMatchObject({
      agregados: ['NumeroDocumento'],
      eliminados: ['NroDocumento'],
    })
    expect(await trabajadores()).toEqual(antes)
  })

  it('después de corregir el perfil en el mapeador, vuelve a sincronizar', async () => {
    await sincronizar()
    alterar = renombrarEnPersonal('NroDocumento', 'NumeroDocumento')

    // 1. "Cargar la API": muestra, esquema nuevo y sugerencias.
    const exploracion = (await (
      await llamar('POST', '/api/admin/integracion/planilla/explorar', { destino: 'trabajadores' })
    ).json()) as {
      esquema: { campos: { ruta: string }[] }
      comparacion: { eliminados: string[] }
      sugerencias: { origen: string; destino: string }[]
      perfil: { relaciones: Relacion[] }
    }
    expect(exploracion.comparacion.eliminados).toEqual(['NroDocumento'])
    const sugerida = exploracion.sugerencias.find((s) => s.destino === 'identificador')
    expect(sugerida?.origen).toBe('NumeroDocumento')

    // 2. Guardar el perfil con la nueva relación y el esquema actual.
    const relaciones = exploracion.perfil.relaciones.map((rel) =>
      rel.destino === 'identificador' ? { ...rel, origen: 'NumeroDocumento' } : rel,
    )
    const guardado = await llamar('PUT', '/api/admin/integracion/perfiles/planilla-trabajadores', {
      relaciones,
      esquemaOrigen: exploracion.esquema,
    })
    expect(guardado.status).toBe(200)
    expect(((await guardado.json()) as { perfil: { version: number } }).perfil.version).toBe(2)

    // 3. Sincronizar de nuevo.
    const r = await sincronizar()
    expect(r.estado).toBe('ok')
    expect(await trabajadores()).toHaveLength(40)
  })

  it('un campo nuevo que el mapeo no usa no bloquea: sincroniza con advertencia', async () => {
    await sincronizar()
    alterar = (url, cuerpo) => {
      if (!url.includes('/personal')) return cuerpo
      const c = cuerpo as { Datos: Record<string, unknown>[] }
      return { ...c, Datos: c.Datos.map((p) => ({ ...p, Turno: 'MAÑANA' })) }
    }
    const r = await sincronizar()
    expect(r.estado).toBe('con-advertencias')
    expect(r.recursos.find((x) => x.destino === 'trabajadores')?.esquema).toBe('con-cambios')
    expect(r.trabajadores?.guardados).toBe(40)
  })

  it('rechaza solo los registros que no se pueden homologar e indica el motivo', async () => {
    await sincronizar()
    alterar = (url, cuerpo) => {
      if (!url.includes('/personal?pagina=1')) return cuerpo
      const c = cuerpo as { Datos: Record<string, unknown>[] }
      return { ...c, Datos: c.Datos.map((p, i) => (i === 0 ? { ...p, EstadoLaboral: 'X' } : p)) }
    }
    const r = await sincronizar()
    expect(r.estado).toBe('con-advertencias')
    const personal = r.recursos.find((x) => x.destino === 'trabajadores')
    expect(personal).toMatchObject({ rechazados: 1, aceptados: 51 })
    expect(personal?.errores[0]).toMatchObject({
      indice: 0,
      campo: 'estado',
      mensaje: '"X" no tiene equivalencia definida',
    })
    expect(r.trabajadores?.guardados).toBe(39)
  })

  it('si la API no responde, informa el error y conserva los datos', async () => {
    await sincronizar()
    const antes = await trabajadores()
    caida = true
    llamadas = 0
    const r = await sincronizar()
    expect(r.estado).toBe('error')
    expect(r.mensaje).toContain('Sin respuesta después de 4 intentos')
    expect(llamadas).toBe(4)
    caida = false
    expect(await trabajadores()).toEqual(antes)
  })

  it('queda registrado en la bitácora y el último resultado se puede consultar', async () => {
    await sincronizar()
    const eventos = (await (await llamar('GET', '/api/admin/bitacora')).json()) as {
      tipo: string
    }[]
    expect(eventos.map((e) => e.tipo)).toContain('sincronizacion-planilla')
    const ultimo = (await (
      await llamar('GET', '/api/admin/integracion/planilla/resultado')
    ).json()) as {
      estado: string
    }
    expect(ultimo.estado).toBe('ok')
  })
})

// ── Perfiles y configuración ─────────────────────────────────────────────────

describe('perfiles de mapeo', () => {
  it('no guarda un perfil con errores (422) y explica por qué', async () => {
    await sincronizar()
    const r = await llamar('PUT', '/api/admin/integracion/perfiles/planilla-trabajadores', {
      relaciones: [{ destino: 'id', origen: 'CampoQueNoExiste' }],
    })
    expect(r.status).toBe(422)
    const { validacion } = (await r.json()) as { validacion: { errores: { campo: string }[] } }
    const campos = validacion.errores.map((e) => e.campo)
    expect(campos).toContain('id')
    expect(campos).toContain('identificador') // obligatorio sin relación
  })

  it('la vista previa aplica relaciones aún no guardadas sobre la muestra de la API', async () => {
    await sincronizar()
    const r = await llamar(
      'POST',
      '/api/admin/integracion/perfiles/planilla-trabajadores/vista-previa',
      {
        relaciones: [
          { destino: 'id', origen: 'IdCodigoTrabajador' },
          { destino: 'identificador', origen: 'NroDocumento' },
          {
            destino: 'nombre',
            origen: 'ApellidosNombres',
            transformaciones: [{ tipo: 'minusculas' }],
          },
          { destino: 'estado', constante: 'activo' },
          { destino: 'tipoPlanillaId', origen: 'CodPlanilla' },
          { destino: 'tipoPago', constante: 'jornal' },
        ],
      },
    )
    const cuerpo = (await r.json()) as {
      validacion: { valido: boolean }
      resultados: { valor: { nombre: string; tipoPago: string }; errores: unknown[] }[]
    }
    expect(cuerpo.validacion.valido).toBe(true)
    expect(cuerpo.resultados).toHaveLength(5)
    expect(cuerpo.resultados[0]?.valor.nombre).toBe(
      cuerpo.resultados[0]?.valor.nombre.toLowerCase(),
    )
    expect(cuerpo.resultados.every((x) => x.errores.length === 0)).toBe(true)
  })

  it('404 si el perfil no existe', async () => {
    expect((await llamar('GET', '/api/admin/integracion/perfiles/no-existe')).status).toBe(404)
  })
})

describe('configuración de la conexión', () => {
  it('muestra los secretos enmascarados y los conserva al guardar', async () => {
    const r = await llamar('GET', '/api/admin/integracion/planilla')
    const { configuracion } = (await r.json()) as {
      configuracion: { conexion: { autenticacion: { valor: string }; reintentos: number } }
    }
    expect(configuracion.conexion.autenticacion.valor).toBe('••••lave')
    expect(JSON.stringify(configuracion)).not.toContain(config.externos.planillaApiKey)

    // Se guarda lo que muestra la pantalla (con el secreto enmascarado) y un cambio.
    const guardar = await llamar('PUT', '/api/admin/integracion/planilla', {
      conexion: { ...configuracion.conexion, reintentos: 1 },
    })
    expect(guardar.status).toBe(200)
    expect((await sincronizar()).estado).toBe('ok') // la clave real se conservó
  })

  it('valida la URL y los reintentos', async () => {
    const url = await llamar('PUT', '/api/admin/integracion/planilla', {
      conexion: { urlBase: 'ftp://x' },
    })
    expect(url.status).toBe(400)
    const reintentos = await llamar('PUT', '/api/admin/integracion/planilla', {
      conexion: { reintentos: 99 },
    })
    expect(reintentos.status).toBe(400)
  })

  it('los filtros son configurables: incluir también poda', async () => {
    await llamar('PUT', '/api/admin/integracion/planilla', {
      filtros: [
        { campo: 'actividadHabitualId', operador: 'en', valores: ['ACT-COSECHA', 'ACT-PODA'] },
      ],
    })
    const r = await sincronizar()
    expect(r.trabajadores).toEqual({ homologados: 52, filtrados: 6, guardados: 46 })
  })
})

describe('acceso por rol', () => {
  it('el usuario de campo lee catálogos y trabajadores, pero no la integración', async () => {
    await sincronizar()
    expect((await llamar('GET', '/api/catalogos', undefined, 'campo.demo')).status).toBe(200)
    expect((await llamar('GET', '/api/trabajadores', undefined, 'campo.demo')).status).toBe(200)
    expect(
      (await llamar('GET', '/api/admin/integracion/planilla', undefined, 'campo.demo')).status,
    ).toBe(403)
  })
})

// ── Demo: el proveedor cambia su API ─────────────────────────────────────────

describe('simulación de cambio de la API de planilla (versión 2)', () => {
  it('el mapeador detecta el cambio, sugiere el campo nuevo y se corrige sin código', async () => {
    await sincronizar()
    const fijada = await llamar('PUT', '/api/admin/integracion/simulacion', { versionPlanilla: 2 })
    expect(await fijada.json()).toEqual({ versionPlanilla: 2 })

    // Con el perfil anterior, la sincronización se detiene y no toca los datos.
    expect((await sincronizar()).estado).toBe('requiere-revision')

    const exploracion = (await (
      await llamar('POST', '/api/admin/integracion/planilla/explorar', { destino: 'trabajadores' })
    ).json()) as {
      esquema: { campos: { ruta: string; tipo: string }[] }
      comparacion: { agregados: string[]; eliminados: string[]; cambiados: { ruta: string }[] }
      sugerencias: { origen: string; destino: string; transformaciones?: unknown[] }[]
      perfil: { relaciones: Relacion[] }
    }
    expect(exploracion.comparacion.agregados).toEqual(['FechaAlta'])
    expect(exploracion.comparacion.eliminados).toEqual(['FechaIngreso'])
    expect(exploracion.comparacion.cambiados.map((c) => c.ruta)).toEqual(['NroDocumento'])
    const fecha = exploracion.sugerencias.find((s) => s.destino === 'fechaIngreso')
    expect(fecha?.origen).toBe('FechaAlta')
    const documento = exploracion.sugerencias.find((s) => s.destino === 'identificador')
    expect(documento?.transformaciones).toEqual([{ tipo: 'aTexto' }])

    const relaciones = exploracion.perfil.relaciones.map((rel) =>
      rel.destino === 'fechaIngreso'
        ? { ...rel, origen: 'FechaAlta' }
        : rel.destino === 'identificador'
          ? { ...rel, transformaciones: [{ tipo: 'aTexto' as const }] }
          : rel,
    )
    const guardado = await llamar('PUT', '/api/admin/integracion/perfiles/planilla-trabajadores', {
      relaciones,
      esquemaOrigen: exploracion.esquema,
    })
    expect(guardado.status).toBe(200)
    expect((await sincronizar()).estado).toBe('ok')
    const lista = await trabajadores()
    expect(lista).toHaveLength(40)
    expect(typeof lista[0]?.identificador).toBe('string')
  })

  it('solo acepta las versiones 1 y 2', async () => {
    const r = await llamar('PUT', '/api/admin/integracion/simulacion', { versionPlanilla: 3 })
    expect(r.status).toBe(400)
    const actual = await llamar('GET', '/api/admin/integracion/simulacion')
    expect(await actual.json()).toEqual({ versionPlanilla: 1 })
  })
})

describe('perfil de salida en el mapeador', () => {
  it('guarda el contrato del ERP como destino y la vista previa usa el último reporte', async () => {
    const explorado = (await (
      await llamar('POST', '/api/admin/integracion/erp/explorar')
    ).json()) as {
      contrato: { campos: { ruta: string }[] }
      perfil: { relaciones: Relacion[] }
    }
    const previaSinReportes = (await (
      await llamar('POST', '/api/admin/integracion/perfiles/erp-parte-cosecha/vista-previa', {
        esquemaDestino: explorado.contrato,
      })
    ).json()) as { resultados: unknown[]; validacion: { valido: boolean } }
    expect(previaSinReportes.resultados).toEqual([])
    expect(previaSinReportes.validacion.valido).toBe(true)

    const r = await llamar('PUT', '/api/admin/integracion/perfiles/erp-parte-cosecha', {
      relaciones: explorado.perfil.relaciones,
      esquemaDestino: explorado.contrato,
    })
    expect(r.status).toBe(200)
    const { perfil } = (await r.json()) as {
      perfil: { huellaDestino: string; esquemaDestino: { campos: unknown[] } }
    }
    expect(perfil.huellaDestino).toMatch(/^[0-9a-f]{16}$/)
    expect(perfil.esquemaDestino.campos.length).toBe(explorado.contrato.campos.length)
  })
})
