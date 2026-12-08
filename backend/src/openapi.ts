/**
 * Contrato de NUESTRA API (OpenAPI 3.1), servido en `/api/openapi.json`. Documenta lo que
 * usan el frontend web y la app de campo. Las APIs externas simuladas no se incluyen: tienen
 * su propio contrato (el ERP publica el suyo en `/externo/erp/v1/esquema`).
 */
const error = { $ref: '#/components/responses/Error' }
const conSesion = [{ token: [] }]

function op(
  resumen: string,
  opciones: {
    publica?: boolean
    rol?: 'admin' | 'campo o admin'
    cuerpo?: Record<string, unknown>
    parametros?: Record<string, unknown>[]
    respuestas?: Record<string, unknown>
  } = {},
) {
  return {
    summary: resumen,
    ...(opciones.rol ? { description: `Requiere rol: ${opciones.rol}.` } : {}),
    ...(opciones.publica ? { security: [] } : { security: conSesion }),
    ...(opciones.parametros ? { parameters: opciones.parametros } : {}),
    ...(opciones.cuerpo
      ? {
          requestBody: {
            required: true,
            content: { 'application/json': { schema: opciones.cuerpo } },
          },
        }
      : {}),
    responses: {
      200: { description: 'OK' },
      ...(opciones.publica ? {} : { 401: error, 403: error }),
      ...opciones.respuestas,
    },
  }
}

const rango = [
  { name: 'desde', in: 'query', required: true, schema: { type: 'string', format: 'date' } },
  { name: 'hasta', in: 'query', required: false, schema: { type: 'string', format: 'date' } },
]
const id = (nombre: string) => [
  { name: nombre, in: 'path', required: true, schema: { type: 'string' } },
]

export const OPENAPI = {
  openapi: '3.1.0',
  info: {
    title: 'Cosecha — marcaje por jabas (demo)',
    version: '0.5.0',
    description:
      'API del backend de la demo. Intermediario entre la API de planilla y la del ERP, sin base de datos. Datos sintéticos.',
  },
  components: {
    securitySchemes: { token: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' } },
    responses: {
      Error: {
        description: 'Error con mensaje legible',
        content: {
          'application/json': {
            schema: { type: 'object', properties: { error: { type: 'string' } } },
          },
        },
      },
    },
    schemas: {
      JabaEntrante: {
        type: 'object',
        required: [
          'id',
          'sku',
          'trabajadorId',
          'fecha',
          'fechaHora',
          'fundoId',
          'loteId',
          'centroCostoId',
          'actividadId',
          'laborId',
          'origen',
        ],
        properties: {
          id: { type: 'string', description: 'Id generado por el dispositivo (idempotencia)' },
          sku: { type: 'string' },
          trabajadorId: { type: 'string' },
          fecha: { type: 'string', format: 'date' },
          fechaHora: { type: 'string' },
          fundoId: { type: 'string' },
          loteId: { type: 'string' },
          centroCostoId: { type: 'string' },
          actividadId: { type: 'string' },
          laborId: { type: 'string' },
          origen: { enum: ['qr', 'manual'] },
        },
      },
      LoteCampo: {
        type: 'object',
        required: ['idLote', 'dispositivo'],
        properties: {
          idLote: { type: 'string', description: 'Un mismo idLote reenviado no duplica nada' },
          dispositivo: { type: 'string' },
          jabas: { type: 'array', items: { $ref: '#/components/schemas/JabaEntrante' } },
          horas: { type: 'array', items: { type: 'object' } },
          partes: { type: 'array', items: { type: 'object' } },
          anulaciones: {
            type: 'array',
            items: {
              type: 'object',
              properties: { jabaId: { type: 'string' }, motivo: { type: 'string' } },
            },
          },
          eventos: { type: 'array', items: { type: 'object' } },
        },
      },
    },
  },
  paths: {
    '/api/salud': { get: op('Estado del servicio', { publica: true }) },
    '/api/openapi.json': { get: op('Este documento', { publica: true }) },
    '/api/auth/usuarios-demo': { get: op('Usuarios demo (sin claves)', { publica: true }) },
    '/api/auth/login': {
      post: op('Iniciar sesión', {
        publica: true,
        cuerpo: {
          type: 'object',
          required: ['usuario', 'clave'],
          properties: {
            usuario: { type: 'string' },
            clave: { type: 'string' },
            dispositivo: { type: 'string' },
          },
        },
        respuestas: { 400: error, 401: error },
      }),
    },
    '/api/auth/yo': { get: op('Usuario de la sesión') },
    '/api/catalogos': { get: op('Catálogos para el inicio de labor') },
    '/api/trabajadores': { get: op('Trabajadores homologados y filtrados') },
    '/api/campo/configuracion': {
      get: op('Patrones de lectura, meta del día y fecha del servidor para el dispositivo', {
        rol: 'campo o admin',
      }),
    },
    '/api/campo/lotes': {
      post: op('Recibir un lote desde un dispositivo de campo', {
        rol: 'campo o admin',
        cuerpo: { $ref: '#/components/schemas/LoteCampo' },
        respuestas: { 400: error, 409: error },
      }),
    },
    '/api/admin/datos': { get: op('Resumen de los datos de trabajo', { rol: 'admin' }) },
    '/api/admin/datos/restaurar': { post: op('Restaurar los datos de ejemplo', { rol: 'admin' }) },
    '/api/admin/bitacora': {
      get: op('Bitácora de eventos', {
        rol: 'admin',
        parametros: [{ name: 'limite', in: 'query', schema: { type: 'integer', maximum: 1000 } }],
      }),
    },
    '/api/admin/jabas/{id}/anular': {
      post: op('Anular una jaba con motivo', {
        rol: 'admin',
        parametros: id('id'),
        cuerpo: {
          type: 'object',
          required: ['motivo'],
          properties: { motivo: { type: 'string' } },
        },
        respuestas: { 400: error, 409: error },
      }),
    },
    '/api/admin/conciliacion': {
      get: op('Parte diario vs. jabas marcadas', { rol: 'admin', parametros: rango }),
    },
    '/api/admin/preplanilla': {
      get: op('Pre-planilla referencial', { rol: 'admin', parametros: rango }),
    },
    '/api/admin/reportes': {
      get: op('Reportes creados', { rol: 'admin' }),
      post: op('Enviar a reporte (crear la foto del período)', {
        rol: 'admin',
        cuerpo: {
          type: 'object',
          required: ['desde'],
          properties: {
            desde: { type: 'string', format: 'date' },
            hasta: { type: 'string', format: 'date' },
          },
        },
        respuestas: { 201: { description: 'Creado' }, 400: error, 409: error },
      }),
    },
    '/api/admin/reportes/{id}': {
      get: op('Detalle de un reporte', { rol: 'admin', parametros: id('id') }),
    },
    '/api/admin/reportes/{id}/anular': {
      post: op('Anular un reporte no enviado', {
        rol: 'admin',
        parametros: id('id'),
        respuestas: { 409: error },
      }),
    },
    '/api/admin/reportes/{id}/enviar': {
      post: op('Enviar el reporte al ERP (o reintentar)', {
        rol: 'admin',
        parametros: id('id'),
        respuestas: { 409: error },
      }),
    },
    '/api/admin/envios': { get: op('Historial de envíos al ERP', { rol: 'admin' }) },
    '/api/admin/integracion/planilla': {
      get: op('Conexión con la planilla (secretos enmascarados) y última sincronización', {
        rol: 'admin',
      }),
      put: op('Cambiar conexión, recursos o filtros', { rol: 'admin', cuerpo: { type: 'object' } }),
    },
    '/api/admin/integracion/planilla/explorar': {
      post: op('Cargar la API: muestra, esquema, cambios y sugerencias', {
        rol: 'admin',
        cuerpo: { type: 'object', properties: { destino: { type: 'string' } } },
        respuestas: { 502: error },
      }),
    },
    '/api/admin/integracion/planilla/sincronizar': {
      post: op('Sincronizar la planilla', { rol: 'admin' }),
    },
    '/api/admin/integracion/planilla/resultado': {
      get: op('Última sincronización', { rol: 'admin' }),
    },
    '/api/admin/integracion/perfiles': { get: op('Perfiles de mapeo', { rol: 'admin' }) },
    '/api/admin/integracion/perfiles/{id}': {
      get: op('Perfil y su semáforo', { rol: 'admin', parametros: id('id') }),
      put: op('Guardar relaciones del perfil', {
        rol: 'admin',
        parametros: id('id'),
        cuerpo: {
          type: 'object',
          properties: {
            relaciones: { type: 'array' },
            esquemaOrigen: { type: 'object' },
            esquemaDestino: { type: 'object', description: 'Solo perfiles de salida' },
          },
        },
        respuestas: { 422: error },
      }),
    },
    '/api/admin/integracion/perfiles/{id}/vista-previa': {
      post: op('Vista previa del mapeo', { rol: 'admin', parametros: id('id') }),
    },
    '/api/admin/integracion/simulacion': {
      get: op('Demo: versión que publica la API de planilla simulada', { rol: 'admin' }),
      put: op('Demo: publicar la versión 1 o 2 de la API de planilla', {
        rol: 'admin',
        cuerpo: {
          type: 'object',
          properties: { versionPlanilla: { type: 'integer', enum: [1, 2] } },
        },
      }),
    },
    '/api/admin/integracion/erp': {
      get: op('Conexión con el ERP (token enmascarado)', { rol: 'admin' }),
      put: op('Cambiar la conexión con el ERP', { rol: 'admin', cuerpo: { type: 'object' } }),
    },
    '/api/admin/integracion/erp/explorar': {
      post: op('Leer el contrato del ERP y sugerir relaciones', {
        rol: 'admin',
        respuestas: { 502: error },
      }),
    },
  },
} as const
