/**
 * Datos sintéticos de la demo, en NUESTRO modelo canónico. Todo es inventado: nombres,
 * documentos, fundos y cifras. La API externa simulada de planilla los expone después con
 * nombres de campo "ajenos" para demostrar el mapeador.
 */
import type { ConfigLectura } from '@compartido/marcaje'
import type {
  Actividad,
  CentroCosto,
  Fecha,
  Fundo,
  Jaba,
  Labor,
  Lote,
  ParametrosPago,
  ParteDiario,
  RegistroHoras,
  TipoPago,
  TipoPlanilla,
  Trabajador,
} from '@compartido/tipos'
import { crearAleatorio, type Aleatorio } from './aleatorio'

export interface ConfiguracionCosecha {
  parametrosPago: ParametrosPago
  pesoPromedioKg: number
  /** Tolerancia de conciliación en porcentaje. */
  toleranciaConciliacion: number
  lectura: ConfigLectura
}

export interface DatosDemo {
  empresa: { id: string; nombre: string }
  campania: { id: string; nombre: string; cultivo: string }
  fundos: Fundo[]
  centrosCosto: CentroCosto[]
  lotes: Lote[]
  actividades: Actividad[]
  labores: Labor[]
  tiposPlanilla: TipoPlanilla[]
  trabajadores: Trabajador[]
  configuracion: ConfiguracionCosecha
  jabas: Jaba[]
  horas: RegistroHoras[]
  partes: ParteDiario[]
}

export interface OpcionesGenerador {
  semilla: number
  /** Último día con datos (`AAAA-MM-DD`). */
  fechaFin: Fecha
  dias?: number
  cantidadTrabajadores?: number
}

export const USUARIO_CAMPO_ID = 'U-CAMPO'
export const DISPOSITIVO_DEMO = 'demo-apk'

const NOMBRES = [
  'Ana',
  'Rosa',
  'María',
  'Carmen',
  'Lucía',
  'Elena',
  'Julia',
  'Sofía',
  'Gloria',
  'Teresa',
  'José',
  'Luis',
  'Carlos',
  'Jorge',
  'Miguel',
  'Pedro',
  'Juan',
  'Víctor',
  'Raúl',
  'Diego',
] as const
const APELLIDOS = [
  'Quispe',
  'Flores',
  'García',
  'Rojas',
  'Huamán',
  'Torres',
  'Vásquez',
  'Mendoza',
  'Castillo',
  'Ramos',
  'Chávez',
  'Paredes',
  'Salazar',
  'Herrera',
  'Cruz',
  'Reyes',
  'Medina',
  'Silva',
] as const

export function generarDatosDemo(opciones: OpcionesGenerador): DatosDemo {
  const azar = crearAleatorio(opciones.semilla)
  const dias = opciones.dias ?? 6

  const fundos: Fundo[] = [
    { id: 'F1', nombre: 'Fundo Las Palmeras' },
    { id: 'F2', nombre: 'Fundo San Isidro' },
  ]

  const lotes: Lote[] = []
  const centrosCosto: CentroCosto[] = []
  for (const fundo of fundos) {
    for (let n = 1; n <= 3; n++) {
      const numero = `${fundo.id.slice(1)}0${n}`
      const cc: CentroCosto = {
        id: `CC-${numero}`,
        codigo: `COS-${numero}`,
        nombre: `Cosecha lote ${numero}`,
      }
      centrosCosto.push(cc)
      lotes.push({
        id: `L-${numero}`,
        nombre: `Lote ${numero}`,
        fundoId: fundo.id,
        centroCostoIds: [cc.id],
        cultivo: 'Uva de mesa',
      })
    }
  }
  // Un lote con dos centros de costo, para mostrar que se puede elegir.
  const compartido: CentroCosto = {
    id: 'CC-102-B',
    codigo: 'COS-102B',
    nombre: 'Cosecha lote 102 (sector B)',
  }
  centrosCosto.push(compartido)
  lotes.find((l) => l.id === 'L-102')?.centroCostoIds.push(compartido.id)

  const actividades: Actividad[] = [
    { id: 'ACT-COSECHA', nombre: 'Cosecha', habilitada: true },
    { id: 'ACT-PODA', nombre: 'Poda', habilitada: false },
    { id: 'ACT-RIEGO', nombre: 'Riego', habilitada: false },
  ]
  const labores: Labor[] = [
    { id: 'LAB-RECOLECCION', nombre: 'Recolección', actividadId: 'ACT-COSECHA' },
    { id: 'LAB-ACARREO', nombre: 'Acarreo de jabas', actividadId: 'ACT-COSECHA' },
    { id: 'LAB-PODA-FORMACION', nombre: 'Poda de formación', actividadId: 'ACT-PODA' },
    { id: 'LAB-RIEGO-GOTEO', nombre: 'Riego por goteo', actividadId: 'ACT-RIEGO' },
  ]
  const tiposPlanilla: TipoPlanilla[] = [
    { id: 'TP-OBREROS', nombre: 'Obreros de campo' },
    { id: 'TP-EVENTUALES', nombre: 'Eventuales' },
    { id: 'TP-CONTRATISTA', nombre: 'Contratista' },
  ]

  const trabajadores = generarTrabajadores(azar, opciones.cantidadTrabajadores ?? 40)

  const configuracion: ConfiguracionCosecha = {
    parametrosPago: {
      tarifaJaba: 120, // S/ 1.20 por jaba
      tarifaHora: 700, // S/ 7.00 por hora
      metaJabasDia: 35,
      bonoJabaSobreMeta: 50, // S/ 0.50 por jaba sobre la meta
    },
    pesoPromedioKg: 8.5,
    toleranciaConciliacion: 5,
    lectura: {
      patronSku: '^J-\\d{6}$',
      patronTrabajador: '^\\d{8}$',
      minutosMaxGrupo: null,
    },
  }

  const { jabas, horas, partes } = generarJornadas(azar, {
    trabajadores: trabajadores.filter((t) => t.estado === 'activo'),
    lotes,
    fechas: fechasHasta(opciones.fechaFin, dias),
  })

  return {
    empresa: { id: 'E1', nombre: 'Agrícola Demo S.A.C.' },
    campania: { id: 'CAMP-2026', nombre: 'Campaña 2026-2027', cultivo: 'Uva de mesa' },
    fundos,
    centrosCosto,
    lotes,
    actividades,
    labores,
    tiposPlanilla,
    trabajadores,
    configuracion,
    jabas,
    horas,
    partes,
  }
}

function generarTrabajadores(azar: Aleatorio, cantidad: number): Trabajador[] {
  const documentos = new Set<string>()
  const trabajadores: Trabajador[] = []
  for (let i = 1; i <= cantidad; i++) {
    let documento: string
    do {
      documento = `${azar.elegir(['4', '7'])}${String(azar.entero(0, 9_999_999)).padStart(7, '0')}`
    } while (documentos.has(documento))
    documentos.add(documento)

    // Los últimos 6 no están activos: 3 cesados y 3 de vacaciones (para mostrar el filtro).
    const estado = i > cantidad - 3 ? 'vacaciones' : i > cantidad - 6 ? 'cesado' : 'activo'
    const sorteo = azar.siguiente()
    const tipoPago: TipoPago = sorteo < 0.6 ? 'destajo' : sorteo < 0.85 ? 'mixto' : 'jornal'
    const planilla = azar.siguiente()

    trabajadores.push({
      id: `T${String(i).padStart(3, '0')}`,
      identificador: documento,
      nombre: `${azar.elegir(APELLIDOS)} ${azar.elegir(APELLIDOS)}, ${azar.elegir(NOMBRES)}`,
      estado,
      tipoPlanillaId:
        planilla < 0.7 ? 'TP-OBREROS' : planilla < 0.9 ? 'TP-EVENTUALES' : 'TP-CONTRATISTA',
      tipoPago,
    })
  }
  return trabajadores
}

function generarJornadas(
  azar: Aleatorio,
  datos: { trabajadores: Trabajador[]; lotes: Lote[]; fechas: Fecha[] },
): { jabas: Jaba[]; horas: RegistroHoras[]; partes: ParteDiario[] } {
  const jabas: Jaba[] = []
  const horas: RegistroHoras[] = []
  const partes: ParteDiario[] = []
  let secuenciaSku = 0

  // Cuatro cuadrillas; cada día cada cuadrilla cosecha en un lote distinto.
  const cuadrillas = [0, 1, 2, 3].map((c) => datos.trabajadores.filter((_, i) => i % 4 === c))

  datos.fechas.forEach((fecha, indiceDia) => {
    cuadrillas.forEach((cuadrilla, indiceCuadrilla) => {
      const lote = datos.lotes[(indiceDia + indiceCuadrilla) % datos.lotes.length] as Lote
      const centroCostoId = lote.centroCostoIds[0] as string
      let jabasDelLote = 0
      let personas = 0

      for (const t of cuadrilla) {
        if (!azar.probabilidad(0.88)) continue // faltó ese día
        personas++
        const minutos = azar.entero(84, 102) * 5 // entre 7 h y 8 h 30
        horas.push({ trabajadorId: t.id, fecha, minutos })

        const cantidad = azar.entero(22, 46) + (t.tipoPago === 'destajo' ? 4 : 0)
        const momentos = Array.from({ length: cantidad }, () => azar.entero(0, minutos)).sort(
          (a, b) => a - b,
        )
        for (const minuto of momentos) {
          secuenciaSku++
          const anulada = azar.probabilidad(0.003)
          jabas.push({
            id: `JB-${secuenciaSku}`,
            sku: `J-${String(secuenciaSku).padStart(6, '0')}`,
            trabajadorId: t.id,
            fecha,
            fechaHora: `${fecha}T${horaDesde(6 * 60 + 30 + minuto)}`,
            fundoId: lote.fundoId,
            loteId: lote.id,
            centroCostoId,
            actividadId: 'ACT-COSECHA',
            laborId: 'LAB-RECOLECCION',
            usuarioId: USUARIO_CAMPO_ID,
            dispositivo: DISPOSITIVO_DEMO,
            origen: 'qr',
            anulada,
            ...(anulada ? { motivoAnulacion: 'Lectura de prueba' } : {}),
          })
          if (!anulada) jabasDelLote++
        }
      }

      if (personas === 0) return
      // El parte del encargado es una estimación: casi siempre cerca, a veces bastante lejos.
      const desvio = azar.probabilidad(0.15) ? azar.entero(80, 90) : azar.entero(94, 106)
      partes.push({
        fecha,
        loteId: lote.id,
        centroCostoId,
        personas,
        jabasEstimadas: Math.round((jabasDelLote * desvio) / 100),
        encargadoId: USUARIO_CAMPO_ID,
      })
    })
  })

  return { jabas, horas, partes }
}

/** Las `dias` fechas consecutivas que terminan en `fechaFin`, en orden. */
export function fechasHasta(fechaFin: Fecha, dias: number): Fecha[] {
  const fin = Date.parse(`${fechaFin}T00:00:00Z`)
  if (Number.isNaN(fin)) throw new RangeError(`Fecha inválida: ${fechaFin}`)
  return Array.from({ length: dias }, (_, i) =>
    new Date(fin - (dias - 1 - i) * 86_400_000).toISOString().slice(0, 10),
  )
}

function horaDesde(minutosDelDia: number): string {
  const h = Math.floor(minutosDelDia / 60) % 24
  const m = minutosDelDia % 60
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:00`
}
