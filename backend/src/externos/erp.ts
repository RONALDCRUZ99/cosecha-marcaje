/**
 * API de ERP SIMULADA: imita el servicio de un ERP cualquiera que recibe partes de cosecha.
 *
 * Tiene su propio contrato (nombres de campo, tipos y reglas), publicado en `/esquema` como
 * JSON Schema para que el mapeador sepa "qué espera" el ERP. Autentica con
 * `Authorization: Bearer <clave>` (distinto de la planilla) y exige `Idempotency-Key` para
 * que un reintento nunca duplique un envío. Puede caerse a propósito (503).
 *
 * El contrato es genérico e inventado; no refleja ningún ERP real.
 */
import { createHash } from 'node:crypto'
import { Hono } from 'hono'
import type { Almacen } from '../almacen/almacen'
import type { ConfigExternos } from '../config'
import { errorExterno, requiereClave, simularRed, type Simulacion } from './simulacion'

/** Contrato que el ERP simulado espera recibir. */
export const ESQUEMA_PARTE_COSECHA = {
  $schema: 'https://json-schema.org/draft/2020-12/schema',
  title: 'ParteCosecha',
  type: 'object',
  required: ['IdLoteEnvio', 'FechaProceso', 'CodEmpresa', 'Detalle'],
  additionalProperties: false,
  properties: {
    IdLoteEnvio: { type: 'string', minLength: 1, maxLength: 64 },
    FechaProceso: { type: 'string', format: 'date' },
    CodEmpresa: { type: 'string', minLength: 1, maxLength: 20 },
    Detalle: {
      type: 'array',
      minItems: 1,
      maxItems: 5000,
      items: {
        type: 'object',
        required: [
          'IdCodigoTrabajador',
          'Fecha',
          'CodCentroCosto',
          'CodLabor',
          'CantidadJabas',
          'HorasTrabajadas',
          'ImporteBruto',
        ],
        additionalProperties: false,
        properties: {
          IdCodigoTrabajador: { type: 'string', minLength: 1, maxLength: 20 },
          Fecha: { type: 'string', format: 'date' },
          CodCentroCosto: { type: 'string', minLength: 1, maxLength: 20 },
          CodLabor: { type: 'string', minLength: 1, maxLength: 20 },
          CantidadJabas: { type: 'integer', minimum: 0 },
          HorasTrabajadas: { type: 'number', minimum: 0, maximum: 24, multipleOf: 0.01 },
          ImporteBruto: { type: 'number', minimum: 0, multipleOf: 0.01 },
        },
      },
    },
  },
} as const

export interface ErrorValidacion {
  campo: string
  mensaje: string
}

interface Recibido {
  acuse: string
  clave: string
  huella: string
  fechaRecepcion: string
  registros: number
  cuerpo: unknown
}

const COLECCION = 'externo-erp-recibidos'

export interface DependenciasErp {
  almacen: Almacen
  config: ConfigExternos
  simulacion: Simulacion
  reloj: () => Date
}

export function crearApiErp({ almacen, config, simulacion, reloj }: DependenciasErp) {
  const api = new Hono()

  // El esquema es documentación pública del ERP: sin latencia, caídas ni clave.
  api.get('/esquema', (c) => c.json(ESQUEMA_PARTE_COSECHA))

  api.use('/partes-cosecha/*', simularRed(config, simulacion))
  api.use('/partes-cosecha', simularRed(config, simulacion))
  const conClave = requiereClave((c) => {
    const [esquema, valor] = (c.req.header('Authorization') ?? '').split(' ')
    return esquema === 'Bearer' ? valor : undefined
  }, config.erpApiKey)
  api.use('/partes-cosecha/*', conClave)
  api.use('/partes-cosecha', conClave)

  api.post('/partes-cosecha', async (c) => {
    const clave = c.req.header('Idempotency-Key')?.trim()
    if (!clave || clave.length > 100) {
      return errorExterno(c, 400, 'FALTA_IDEMPOTENCIA', 'Envíe la cabecera Idempotency-Key')
    }
    const cuerpo: unknown = await c.req.json().catch(() => undefined)
    if (cuerpo === undefined) {
      return errorExterno(c, 400, 'JSON_INVALIDO', 'El cuerpo no es JSON válido')
    }

    const errores = validarParteCosecha(cuerpo)
    if (errores.length > 0) {
      return errorExterno(c, 422, 'VALIDACION', 'El parte no cumple el esquema', { errores })
    }

    const recibidos = await almacen.leer<Recibido[]>(COLECCION, () => [])
    const huella = huellaDe(cuerpo)
    const previo = recibidos.find((r) => r.clave === clave)
    if (previo) {
      if (previo.huella !== huella) {
        return errorExterno(
          c,
          409,
          'CLAVE_REUTILIZADA',
          'La Idempotency-Key ya se usó con un contenido distinto',
        )
      }
      return c.json(acuse(previo, true), 200)
    }

    const nuevo: Recibido = {
      acuse: `ACU-${String(recibidos.length + 1).padStart(6, '0')}`,
      clave,
      huella,
      fechaRecepcion: reloj().toISOString(),
      registros: (cuerpo as { Detalle: unknown[] }).Detalle.length,
      cuerpo,
    }
    recibidos.push(nuevo)
    await almacen.escribir(COLECCION, recibidos)
    return c.json(acuse(nuevo, false), 201)
  })

  api.get('/partes-cosecha/:acuse', async (c) => {
    const recibidos = await almacen.leer<Recibido[]>(COLECCION, () => [])
    const encontrado = recibidos.find((r) => r.acuse === c.req.param('acuse'))
    if (!encontrado) return errorExterno(c, 404, 'NO_ENCONTRADO', 'No existe ese acuse')
    return c.json({ ...acuse(encontrado, false), Contenido: encontrado.cuerpo })
  })

  return api
}

function acuse(r: Recibido, duplicado: boolean) {
  return {
    NumeroAcuse: r.acuse,
    Estado: 'RECIBIDO',
    FechaRecepcion: r.fechaRecepcion,
    Registros: r.registros,
    Duplicado: duplicado,
  }
}

function huellaDe(valor: unknown): string {
  return createHash('sha256').update(JSON.stringify(valor)).digest('hex')
}

// ── Validación del contrato (equivalente a ESQUEMA_PARTE_COSECHA) ─────────────

const FECHA = /^\d{4}-\d{2}-\d{2}$/

export function validarParteCosecha(cuerpo: unknown): ErrorValidacion[] {
  const errores: ErrorValidacion[] = []
  const error = (campo: string, mensaje: string) => errores.push({ campo, mensaje })

  if (!esObjeto(cuerpo)) {
    error('', 'Se esperaba un objeto')
    return errores
  }
  const esquema = ESQUEMA_PARTE_COSECHA
  sobrantes(cuerpo, Object.keys(esquema.properties), '', error)
  texto(cuerpo.IdLoteEnvio, 'IdLoteEnvio', 64, error)
  fecha(cuerpo.FechaProceso, 'FechaProceso', error)
  texto(cuerpo.CodEmpresa, 'CodEmpresa', 20, error)

  const detalle = cuerpo.Detalle
  if (!Array.isArray(detalle)) {
    error('Detalle', 'Es obligatorio y debe ser una lista')
    return errores
  }
  if (detalle.length === 0) error('Detalle', 'Debe tener al menos un registro')
  if (detalle.length > esquema.properties.Detalle.maxItems) {
    error('Detalle', `No puede tener más de ${esquema.properties.Detalle.maxItems} registros`)
  }

  const camposItem = Object.keys(esquema.properties.Detalle.items.properties)
  detalle.forEach((item, i) => {
    const base = `Detalle[${i}]`
    if (!esObjeto(item)) {
      error(base, 'Se esperaba un objeto')
      return
    }
    sobrantes(item, camposItem, `${base}.`, error)
    texto(item.IdCodigoTrabajador, `${base}.IdCodigoTrabajador`, 20, error)
    fecha(item.Fecha, `${base}.Fecha`, error)
    texto(item.CodCentroCosto, `${base}.CodCentroCosto`, 20, error)
    texto(item.CodLabor, `${base}.CodLabor`, 20, error)
    if (!Number.isInteger(item.CantidadJabas) || (item.CantidadJabas as number) < 0) {
      error(`${base}.CantidadJabas`, 'Debe ser un entero mayor o igual a 0')
    }
    decimal2(item.HorasTrabajadas, `${base}.HorasTrabajadas`, 24, error)
    decimal2(item.ImporteBruto, `${base}.ImporteBruto`, Number.MAX_SAFE_INTEGER, error)
  })
  return errores
}

type Registrar = (campo: string, mensaje: string) => void

function esObjeto(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v)
}

function sobrantes(
  obj: Record<string, unknown>,
  permitidos: string[],
  base: string,
  error: Registrar,
) {
  for (const clave of Object.keys(obj)) {
    if (!permitidos.includes(clave)) error(`${base}${clave}`, 'Campo no permitido')
  }
}

function texto(v: unknown, campo: string, max: number, error: Registrar) {
  if (typeof v !== 'string' || v.trim() === '') error(campo, 'Es obligatorio y debe ser texto')
  else if (v.length > max) error(campo, `No puede superar ${max} caracteres`)
}

function fecha(v: unknown, campo: string, error: Registrar) {
  // Además del formato, la fecha debe existir (rechaza 2026-02-30).
  const instante = typeof v === 'string' && FECHA.test(v) ? Date.parse(`${v}T00:00:00Z`) : NaN
  const valida = !Number.isNaN(instante) && new Date(instante).toISOString().slice(0, 10) === v
  if (!valida) error(campo, 'Debe ser una fecha AAAA-MM-DD válida')
}

function decimal2(v: unknown, campo: string, max: number, error: Registrar) {
  if (typeof v !== 'number' || !Number.isFinite(v) || v < 0 || v > max) {
    error(campo, `Debe ser un número entre 0 y ${max}`)
    return
  }
  // Máximo dos decimales (tolerando la representación binaria: 0.1 + 0.2).
  if (Math.abs(Math.round(v * 100) - v * 100) > 1e-6) {
    error(campo, 'Admite como máximo 2 decimales')
  }
}
