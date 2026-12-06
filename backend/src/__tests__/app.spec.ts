import type { EventoLog } from '@compartido/tipos'
import { beforeEach, describe, expect, it } from 'vitest'
import { AlmacenMemoria } from '../almacen/almacen'
import { crearApp } from '../app'
import { leerConfig } from '../config'

const config = leerConfig({ SECRETO_TOKEN: 'secreto-de-pruebas-con-mas-de-32-caracteres' })
const reloj = () => new Date('2026-12-05T13:00:00Z')

let app: ReturnType<typeof crearApp>

beforeEach(() => {
  app = crearApp({ config, almacen: new AlmacenMemoria(), reloj })
})

function post(ruta: string, cuerpo: unknown, token?: string) {
  return app.request(ruta, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(cuerpo),
  })
}

function get(ruta: string, token?: string) {
  return app.request(ruta, { headers: token ? { Authorization: `Bearer ${token}` } : {} })
}

async function ingresar(usuario: string, clave = 'demo2026'): Promise<string> {
  const respuesta = await post('/api/auth/login', { usuario, clave, dispositivo: 'pruebas' })
  expect(respuesta.status).toBe(200)
  return ((await respuesta.json()) as { token: string }).token
}

describe('salud y rutas', () => {
  it('responde salud sin sesión', async () => {
    const r = await get('/api/salud')
    expect(r.status).toBe(200)
    expect(await r.json()).toMatchObject({ estado: 'ok' })
  })

  it('404 en JSON para rutas inexistentes', async () => {
    const r = await get('/api/no-existe')
    expect(r.status).toBe(404)
    expect(await r.json()).toEqual({ error: 'Ruta no encontrada' })
  })

  it('lista los usuarios demo sin exponer claves', async () => {
    const lista = await (await get('/api/auth/usuarios-demo')).json()
    expect(lista).toEqual([
      { usuario: 'admin.demo', nombre: 'Administración', rol: 'admin' },
      { usuario: 'campo.demo', nombre: 'Encargado de campo', rol: 'campo' },
    ])
    expect(JSON.stringify(lista)).not.toContain('demo2026')
  })
})

describe('inicio de sesión', () => {
  it('ingresa con los dos usuarios demo y devuelve su rol', async () => {
    for (const [usuario, rol] of [
      ['admin.demo', 'admin'],
      ['campo.demo', 'campo'],
    ]) {
      const r = await post('/api/auth/login', { usuario, clave: 'demo2026' })
      const cuerpo = (await r.json()) as { token: string; expira: string; usuario: { rol: string } }
      expect(r.status).toBe(200)
      expect(cuerpo.usuario.rol).toBe(rol)
      expect(cuerpo.token.split('.')).toHaveLength(3)
      expect(cuerpo.expira).toBe('2026-12-06T01:00:00.000Z') // 12 h
    }
  })

  it('ignora mayúsculas y espacios en el usuario', async () => {
    const r = await post('/api/auth/login', { usuario: '  Admin.Demo ', clave: 'demo2026' })
    expect(r.status).toBe(200)
  })

  it('rechaza clave incorrecta o usuario inexistente con el mismo mensaje', async () => {
    const malaClave = await post('/api/auth/login', { usuario: 'admin.demo', clave: 'x' })
    const sinUsuario = await post('/api/auth/login', { usuario: 'nadie', clave: 'demo2026' })
    expect(malaClave.status).toBe(401)
    expect(sinUsuario.status).toBe(401)
    expect(await malaClave.json()).toEqual(await sinUsuario.json())
  })

  it('400 si faltan datos o el cuerpo no es JSON', async () => {
    expect((await post('/api/auth/login', { usuario: 'admin.demo' })).status).toBe(400)
    const r = await app.request('/api/auth/login', { method: 'POST', body: 'no es json' })
    expect(r.status).toBe(400)
  })

  it('"yo" devuelve el usuario de la sesión', async () => {
    const token = await ingresar('campo.demo')
    expect(await (await get('/api/auth/yo', token)).json()).toMatchObject({
      usuario: 'campo.demo',
      rol: 'campo',
    })
  })

  it('rechaza tokens ausentes, mal formados o firmados con otro secreto', async () => {
    expect((await get('/api/auth/yo')).status).toBe(401)
    expect((await get('/api/auth/yo', 'basura')).status).toBe(401)

    const otraApp = crearApp({
      config: { ...config, secretoToken: 'otro-secreto-distinto-de-mas-de-32-caracteres' },
      almacen: new AlmacenMemoria(),
      reloj,
    })
    const r = await otraApp.request('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ usuario: 'admin.demo', clave: 'demo2026' }),
    })
    const { token } = (await r.json()) as { token: string }
    expect((await get('/api/auth/yo', token)).status).toBe(401)
  })
})

describe('control por rol', () => {
  it('el usuario de campo no entra a rutas de administración', async () => {
    const token = await ingresar('campo.demo')
    const r = await get('/api/admin/datos', token)
    expect(r.status).toBe(403)
  })

  it('sin sesión, las rutas de administración piden ingresar', async () => {
    expect((await get('/api/admin/datos')).status).toBe(401)
  })

  it('el administrador restaura los datos de ejemplo', async () => {
    const token = await ingresar('admin.demo')
    expect(await (await get('/api/admin/datos', token)).json()).toMatchObject({ cargados: false })

    const r = await post('/api/admin/datos/restaurar', {}, token)
    expect(r.status).toBe(200)
    const resumen = (await r.json()) as {
      cargados: boolean
      trabajadores: number
      fechas: string[]
    }
    expect(resumen.cargados).toBe(true)
    expect(resumen.trabajadores).toBe(40)
    expect(resumen.fechas.at(-1)).toBe('2026-12-05')
  })
})

describe('bitácora', () => {
  it('registra ingresos correctos, fallidos y restauraciones, lo más reciente primero', async () => {
    await post('/api/auth/login', { usuario: 'admin.demo', clave: 'mala', dispositivo: 'pda-01' })
    const token = await ingresar('admin.demo')
    await post('/api/admin/datos/restaurar', {}, token)

    const eventos = (await (await get('/api/admin/bitacora', token)).json()) as EventoLog[]
    expect(eventos.map((e) => e.tipo)).toEqual([
      'datos-restaurados',
      'inicio-sesion',
      'inicio-sesion-fallido',
    ])
    expect(eventos[2]).toMatchObject({ usuarioId: null, dispositivo: 'pda-01' })
    expect(eventos[1]).toMatchObject({
      usuarioId: 'U-ADMIN',
      fechaHora: '2026-12-05T13:00:00.000Z',
    })
  })

  it('la clave nunca queda en la bitácora', async () => {
    await post('/api/auth/login', { usuario: 'admin.demo', clave: 'clave-secreta-equivocada' })
    const token = await ingresar('admin.demo')
    const texto = await (await get('/api/admin/bitacora', token)).text()
    expect(texto).not.toContain('clave-secreta-equivocada')
    expect(texto).not.toContain('demo2026')
  })
})

describe('configuración', () => {
  it('en producción exige un secreto de al menos 32 caracteres', () => {
    expect(() => leerConfig({ NODE_ENV: 'production' })).toThrow('SECRETO_TOKEN')
    expect(() => leerConfig({ NODE_ENV: 'production', SECRETO_TOKEN: 'corto' })).toThrow()
  })

  it('rechaza números mal escritos', () => {
    expect(() => leerConfig({ PUERTO: 'ochenta' })).toThrow('entero')
  })
})

describe('contrato OpenAPI', () => {
  it('se publica y documenta las rutas principales', async () => {
    const doc = (await (await get('/api/openapi.json')).json()) as {
      openapi: string
      paths: Record<string, unknown>
    }
    expect(doc.openapi).toBe('3.1.0')
    for (const ruta of ['/api/auth/login', '/api/campo/lotes', '/api/admin/reportes/{id}/enviar']) {
      expect(doc.paths).toHaveProperty([ruta])
    }
  })
})

describe('vencimiento de la sesión', () => {
  it('se mide con el reloj del servidor: vale dentro del plazo y vence después', async () => {
    let ahora = new Date('2026-12-05T13:00:00Z')
    app = crearApp({ config, almacen: new AlmacenMemoria(), reloj: () => ahora })
    const token = await ingresar('admin.demo')

    ahora = new Date(ahora.getTime() + (config.horasSesion * 3600 - 60) * 1000)
    expect((await get('/api/auth/yo', token)).status).toBe(200)

    ahora = new Date(ahora.getTime() + 120 * 1000)
    expect((await get('/api/auth/yo', token)).status).toBe(401)
  })
})
