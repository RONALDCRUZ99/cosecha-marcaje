/**
 * Tablero del día para administración: qué se cosechó, dónde, a qué ritmo y qué hay que mirar.
 */
import { conciliar } from '@compartido/conciliacion'
import { calcularPreplanilla } from '@compartido/preplanilla'
import type { Fecha, Id } from '@compartido/tipos'
import type { DatosDemo } from '../datos/generador'

type Catalogos = Pick<DatosDemo, 'fundos' | 'lotes'>

export interface Tablero {
  fecha: Fecha
  /** Días con jabas registradas, del más antiguo al más reciente. */
  fechasDisponibles: Fecha[]
  totales: {
    jabas: number
    kg: number
    trabajadores: number
    montoReferencial: number
    anuladas: number
  }
  meta: { jabasPorTrabajador: number; trabajadoresConMeta: number }
  /** Jabas por hora del día (para ver el ritmo y cuándo cambió). */
  porHora: { hora: number; jabas: number }[]
  /** Jabas de los últimos días, para comparar el día con su semana. */
  ultimosDias: { fecha: Fecha; jabas: number }[]
  porFundo: { id: Id; nombre: string; jabas: number; kg: number; trabajadores: number }[]
  porLote: {
    id: Id
    nombre: string
    fundoId: Id
    jabas: number
    kg: number
    trabajadores: number
    jabasEstimadas: number | null
    estado: 'ok' | 'revisar' | 'sin-parte'
    diferenciaPorcentaje: number | null
  }[]
  alertas: { lotesPorRevisar: number; trabajadoresSinHoras: number; lotesSinParte: number }
}

export function calcularTablero(
  fechaPedida: Fecha | undefined,
  datos: Pick<DatosDemo, 'trabajadores' | 'jabas' | 'horas' | 'partes' | 'configuracion'>,
  catalogos: Catalogos,
): Tablero {
  const fechasDisponibles = [...new Set(datos.jabas.map((j) => j.fecha))].sort()
  const fecha = fechaPedida ?? fechasDisponibles.at(-1) ?? new Date().toISOString().slice(0, 10)
  const { configuracion } = datos

  const delDia = datos.jabas.filter((j) => j.fecha === fecha)
  const validas = delDia.filter((j) => !j.anulada)
  const pre = calcularPreplanilla({
    trabajadores: datos.trabajadores,
    jabas: validas,
    horas: datos.horas.filter((h) => h.fecha === fecha),
    parametros: configuracion.parametrosPago,
    pesoPromedioKg: configuracion.pesoPromedioKg,
  })
  const conciliacion = conciliar(
    datos.partes.filter((p) => p.fecha === fecha),
    validas,
    configuracion.toleranciaConciliacion,
  )
  const nombreFundo = new Map(catalogos.fundos.map((f) => [f.id, f.nombre]))
  const lotes = new Map(catalogos.lotes.map((l) => [l.id, l]))

  const porHora = new Map<number, number>()
  for (const j of validas) {
    const hora = Number(j.fechaHora.slice(11, 13))
    if (Number.isInteger(hora)) porHora.set(hora, (porHora.get(hora) ?? 0) + 1)
  }
  const horas = [...porHora.keys()]
  const desde = horas.length ? Math.min(...horas) : 6
  const hasta = horas.length ? Math.max(...horas) : 14

  const meta = configuracion.parametrosPago.metaJabasDia
  return {
    fecha,
    fechasDisponibles,
    totales: {
      jabas: pre.totalJabas,
      kg: pre.totalKg,
      trabajadores: pre.filas.filter((f) => f.jabas > 0).length,
      montoReferencial: pre.totalMonto,
      anuladas: delDia.length - validas.length,
    },
    meta: {
      jabasPorTrabajador: meta,
      trabajadoresConMeta: pre.filas.filter((f) => f.jabas >= meta).length,
    },
    porHora: Array.from({ length: hasta - desde + 1 }, (_, i) => ({
      hora: desde + i,
      jabas: porHora.get(desde + i) ?? 0,
    })),
    ultimosDias: fechasDisponibles
      .filter((f) => f <= fecha)
      .slice(-7)
      .map((f) => ({
        fecha: f,
        jabas: datos.jabas.filter((j) => j.fecha === f && !j.anulada).length,
      })),
    porFundo: pre.porFundo.map((f) => ({ ...f, nombre: nombreFundo.get(f.id) ?? f.id })),
    porLote: pre.porLote
      .map((l) => {
        const c = conciliacion.find((x) => x.loteId === l.id)
        return {
          ...l,
          nombre: lotes.get(l.id)?.nombre ?? l.id,
          fundoId: lotes.get(l.id)?.fundoId ?? '',
          jabasEstimadas: c?.jabasEstimadas ?? null,
          estado: c?.estado ?? ('sin-parte' as const),
          diferenciaPorcentaje: c?.diferenciaPorcentaje ?? null,
        }
      })
      .sort((a, b) => b.jabas - a.jabas),
    alertas: {
      lotesPorRevisar: conciliacion.filter((c) => c.estado === 'revisar').length,
      lotesSinParte: conciliacion.filter((c) => c.estado === 'sin-parte').length,
      trabajadoresSinHoras: pre.filas.filter((f) => f.diasSinHoras > 0).length,
    },
  }
}
