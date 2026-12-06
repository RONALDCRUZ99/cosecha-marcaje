import { beforeEach, describe, expect, it } from 'vitest'
import { AlmacenMemoria } from '../almacen/almacen'
import { crearApp } from '../app'
import { leerConfig } from '../config'
import { validarConfiguracion } from '../datos/configuracion'
import { generarDatosDemo, type ConfiguracionCosecha } from '../datos/generador'
import { RepositorioDatos } from '../datos/repositorio'
import type { Tablero } from '../reportes/tablero'

const config = leerConfig({
  SECRETO_TOKEN: 'secreto-de-pruebas-con-mas-de-32-caracteres',
  LATENCIA_MIN_MS: '0',
  LATENCIA_MAX_MS: '0',
  PROBABILIDAD_ERROR: '0',
})

let app: ReturnType<typeof crearApp>
const tokens = new Map<string, string>()

beforeEach(async () => {
  tokens.clear()
  const almacen = new AlmacenMemoria()
  await new RepositorioDatos(almacen).reemplazarTodo(
    generarDatosDemo({ semilla: 2026, fechaFin: '2026-12-05' }),
  )
  app = crearApp({
    config,
    almacen,
    reloj: () => new Date('2026-12-05T13:00:00Z'),
    simulacion: { esperar: async () => {}, azar: () => 0.5 },
  })
})

async function llamar(metodo: string, ruta: string, cuerpo?: unknown, usuario = 'admin.demo') {
  if (!tokens.has(usuario)) {
    const r = await app.request('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ usuario, clave: 'demo2026' }),
    })
    tokens.set(usuario, ((await r.json()) as { token: string }).token)
  }
  return app.request(ruta, {
    method: metodo,
    headers: { Authorization: `Bearer ${tokens.get(usuario)}`, 'Content-Type': 'application/json' },
    ...(cuerpo !== undefined ? { body: JSON.stringify(cuerpo) } : {}),
  })
}

describe('tablero del día', () => {
  it('por defecto muestra el último día con jabas, con totales coherentes', async () => {
    const t = (await (await llamar('GET', '/api/admin/tablero')).json()) as Tablero
    expect(t.fecha).toBe('2026-12-05')
    expect(t.fechasDisponibles).toHaveLength(6)
    expect(t.totales.jabas).toBeGreaterThan(500)
    expect(t.totales.kg).toBeCloseTo(t.totales.jabas * 8.5, 1)
    expect(t.porLote.reduce((s, l) => s + l.jabas, 0)).toBe(t.totales.jabas)
    expect(t.porFundo.reduce((s, f) => s + f.jabas, 0)).toBe(t.totales.jabas)
    expect(t.porHora.reduce((s, h) => s + h.jabas, 0)).toBe(t.totales.jabas)
    expect(t.porLote[0]?.nombre).toMatch(/^Lote /)
    expect(t.porFundo.map((f) => f.nombre)).toContain('Fundo Las Palmeras')
  })

  it('trae la semana para comparar y las alertas del día', async () => {
    const t = (await (await llamar('GET', '/api/admin/tablero?fecha=2026-12-03')).json()) as Tablero
    expect(t.fecha).toBe('2026-12-03')
    expect(t.ultimosDias.map((d) => d.fecha)).toEqual([
      '2026-11-30',
      '2026-12-01',
      '2026-12-02',
      '2026-12-03',
    ])
    expect(t.alertas.trabajadoresSinHoras).toBe(0)
    expect(t.meta.jabasPorTrabajador).toBe(35)
    expect(t.meta.trabajadoresConMeta).toBeLessThanOrEqual(t.totales.trabajadores)
  })

  it('un día sin datos devuelve totales en cero, sin fallar', async () => {
    const t = (await (await llamar('GET', '/api/admin/tablero?fecha=2026-10-01')).json()) as Tablero
    expect(t.totales.jabas).toBe(0)
    expect(t.porLote).toEqual([])
  })

  it('valida la fecha y es solo para administración', async () => {
    expect((await llamar('GET', '/api/admin/tablero?fecha=05-12-2026')).status).toBe(400)
    expect((await llamar('GET', '/api/admin/tablero', undefined, 'campo.demo')).status).toBe(403)
  })
})

describe('configuración', () => {
  it('se lee, se guarda y cambia los cálculos', async () => {
    const actual = (await (
      await llamar('GET', '/api/admin/configuracion')
    ).json()) as ConfiguracionCosecha
    expect(actual.parametrosPago.metaJabasDia).toBe(35)

    const nueva = { ...actual, parametrosPago: { ...actual.parametrosPago, metaJabasDia: 10 } }
    const r = await llamar('PUT', '/api/admin/configuracion', nueva)
    expect(r.status).toBe(200)

    const t = (await (await llamar('GET', '/api/admin/tablero')).json()) as Tablero
    expect(t.meta.jabasPorTrabajador).toBe(10)
    expect(t.meta.trabajadoresConMeta).toBe(t.totales.trabajadores)

    const eventos = (await (await llamar('GET', '/api/admin/bitacora')).json()) as {
      tipo: string
    }[]
    expect(eventos.map((e) => e.tipo)).toContain('configuracion-actualizada')
  })

  it('rechaza valores inválidos con errores por campo (422)', async () => {
    const actual = (await (
      await llamar('GET', '/api/admin/configuracion')
    ).json()) as ConfiguracionCosecha
    const r = await llamar('PUT', '/api/admin/configuracion', {
      ...actual,
      pesoPromedioKg: -1,
      lectura: { ...actual.lectura, patronSku: '([' },
    })
    expect(r.status).toBe(422)
    const { errores } = (await r.json()) as { errores: { campo: string }[] }
    expect(errores.map((e) => e.campo).sort()).toEqual(['lectura.patronSku', 'pesoPromedioKg'])
  })
})

describe('validarConfiguracion', () => {
  const base = generarDatosDemo({ semilla: 1, fechaFin: '2026-12-05' }).configuracion

  it('acepta la configuración de ejemplo y el límite de tiempo vacío', () => {
    expect(validarConfiguracion(base).ok).toBe(true)
    expect(
      validarConfiguracion({ ...base, lectura: { ...base.lectura, minutosMaxGrupo: 15 } }).ok,
    ).toBe(true)
  })

  it('exige montos enteros en céntimos y patrones distintos', () => {
    const r = validarConfiguracion({
      ...base,
      parametrosPago: { ...base.parametrosPago, tarifaJaba: 1.5, metaJabasDia: 0 },
      lectura: { ...base.lectura, patronTrabajador: base.lectura.patronSku },
    })
    expect(r.ok).toBe(false)
    if (r.ok) return
    expect(r.errores.map((e) => e.campo).sort()).toEqual([
      'lectura.patronTrabajador',
      'parametrosPago.metaJabasDia',
      'parametrosPago.tarifaJaba',
    ])
  })
})
