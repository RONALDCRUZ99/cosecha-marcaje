/**
 * Esquemas de NUESTRO modelo canónico, como destino de la entrada (planilla y catálogos).
 * Los `alias` ayudan a las sugerencias automáticas: son nombres habituales en otras APIs.
 */
import type { CampoEsquema, Esquema } from './tipos'

function campo(
  ruta: string,
  tipo: CampoEsquema['tipo'],
  descripcion: string,
  extra: Partial<CampoEsquema> = {},
): CampoEsquema {
  return { ruta, tipo, obligatorio: true, anulable: false, descripcion, ...extra }
}

const opcional = { obligatorio: false, anulable: true } as const

export const ESQUEMA_TRABAJADOR: Esquema = {
  campos: [
    campo('id', 'texto', 'Código único del trabajador en la planilla', {
      alias: ['IdCodigoTrabajador', 'CodigoTrabajador', 'IdTrabajador', 'CodTrabajador'],
    }),
    campo('identificador', 'texto', 'Valor del QR del fotocheck (DNI, código…)', {
      alias: ['NroDocumento', 'NumeroDocumento', 'DNI', 'Documento'],
    }),
    campo('nombre', 'texto', 'Apellidos y nombres', {
      alias: ['ApellidosNombres', 'NombreCompleto', 'Nombres'],
    }),
    campo('estado', 'texto', 'activo | cesado | vacaciones', {
      alias: ['EstadoLaboral', 'Situacion', 'Estado'],
    }),
    campo('tipoPlanillaId', 'texto', 'Código del tipo de planilla', {
      alias: ['CodPlanilla', 'TipoPlanilla', 'Planilla'],
    }),
    campo('tipoPago', 'texto', 'destajo | jornal | mixto', {
      alias: ['ModalidadPago', 'FormaPago', 'TipoPago'],
    }),
    campo('actividadHabitualId', 'texto', 'Actividad habitual (para filtrar a cosecha)', {
      ...opcional,
      alias: ['CodActividadHabitual', 'Actividad', 'CodActividad'],
    }),
    campo('fechaIngreso', 'fecha', 'Fecha de ingreso', {
      ...opcional,
      formato: 'AAAA-MM-DD',
      alias: ['FechaIngreso', 'FecIngreso', 'FechaAlta'],
    }),
  ],
}

/** Valores que aceptan los campos con lista cerrada del trabajador. */
export const VALORES_TRABAJADOR = {
  estado: ['activo', 'cesado', 'vacaciones'],
  tipoPago: ['destajo', 'jornal', 'mixto'],
} as const

export const ESQUEMA_FUNDO: Esquema = {
  campos: [
    campo('id', 'texto', 'Código del fundo', { alias: ['CodFundo', 'IdFundo'] }),
    campo('nombre', 'texto', 'Nombre del fundo', { alias: ['DescFundo', 'NombreFundo'] }),
  ],
}

export const ESQUEMA_LOTE: Esquema = {
  campos: [
    campo('id', 'texto', 'Código del lote', { alias: ['CodLote', 'IdLote'] }),
    campo('nombre', 'texto', 'Nombre del lote', { alias: ['DescLote', 'NombreLote'] }),
    campo('fundoId', 'texto', 'Fundo al que pertenece', { alias: ['CodFundo', 'IdFundo'] }),
    campo('centroCostoIds', 'lista', 'Centros de costo (el primero es el principal)', {
      tipoElemento: 'texto',
      alias: ['CentrosCosto', 'CodCentroCosto'],
    }),
    campo('cultivo', 'texto', 'Cultivo', { ...opcional, alias: ['Cultivo'] }),
  ],
}

export const ESQUEMA_CENTRO_COSTO: Esquema = {
  campos: [
    campo('id', 'texto', 'Código del centro de costo', {
      alias: ['CodCentroCosto', 'IdCentroCosto'],
    }),
    campo('codigo', 'texto', 'Código contable', { alias: ['CodContable', 'CuentaContable'] }),
    campo('nombre', 'texto', 'Nombre', { alias: ['DescCentroCosto'] }),
  ],
}

export const ESQUEMA_ACTIVIDAD: Esquema = {
  campos: [
    campo('id', 'texto', 'Código de la actividad', { alias: ['CodActividad', 'IdActividad'] }),
    campo('nombre', 'texto', 'Nombre', { alias: ['DescActividad'] }),
  ],
}

export const ESQUEMA_LABOR: Esquema = {
  campos: [
    campo('id', 'texto', 'Código de la labor', { alias: ['CodLabor', 'IdLabor'] }),
    campo('nombre', 'texto', 'Nombre', { alias: ['DescLabor'] }),
    campo('actividadId', 'texto', 'Actividad a la que pertenece', {
      alias: ['CodActividad', 'IdActividad'],
    }),
  ],
}

export const ESQUEMA_TIPO_PLANILLA: Esquema = {
  campos: [
    campo('id', 'texto', 'Código del tipo de planilla', { alias: ['CodPlanilla'] }),
    campo('nombre', 'texto', 'Nombre', { alias: ['DescPlanilla'] }),
  ],
}

/** Nuestro paquete de cosecha, como ORIGEN del perfil de salida hacia el ERP. */
export const ESQUEMA_PAQUETE_COSECHA: Esquema = {
  campos: [
    campo('id', 'texto', 'Identificador único del envío', { alias: ['IdLoteEnvio', 'IdEnvio'] }),
    campo('fecha', 'fecha', 'Fecha de proceso', {
      formato: 'AAAA-MM-DD',
      alias: ['FechaProceso', 'FechaEnvio'],
    }),
    campo('empresaId', 'texto', 'Empresa', { alias: ['CodEmpresa', 'IdEmpresa'] }),
    campo('desde', 'fecha', 'Primer día del reporte', { formato: 'AAAA-MM-DD' }),
    campo('hasta', 'fecha', 'Último día del reporte', { formato: 'AAAA-MM-DD' }),
    campo('detalle', 'lista', 'Una línea por trabajador, día, centro de costo y labor', {
      tipoElemento: 'objeto',
      alias: ['Detalle', 'Lineas'],
    }),
    campo('detalle[].trabajadorId', 'texto', 'Código del trabajador', {
      alias: ['IdCodigoTrabajador', 'CodTrabajador'],
    }),
    campo('detalle[].fecha', 'fecha', 'Día trabajado', { formato: 'AAAA-MM-DD', alias: ['Fecha'] }),
    campo('detalle[].centroCostoId', 'texto', 'Centro de costo', {
      alias: ['CodCentroCosto', 'CentroCosto'],
    }),
    campo('detalle[].laborId', 'texto', 'Labor', { alias: ['CodLabor', 'Labor'] }),
    campo('detalle[].jabas', 'entero', 'Jabas cosechadas', {
      alias: ['CantidadJabas', 'Jabas'],
    }),
    campo('detalle[].minutos', 'entero', 'Minutos trabajados', {
      alias: ['MinutosTrabajados', 'HorasTrabajadas'],
    }),
    campo('detalle[].monto', 'entero', 'Monto bruto referencial en céntimos', {
      alias: ['ImporteBruto', 'Monto'],
    }),
  ],
}
