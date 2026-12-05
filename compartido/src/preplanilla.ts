/**
 * Pre-planilla de cosecha: monto bruto REFERENCIAL por trabajador y resúmenes por fundo,
 * lote y centro de costo. No aplica reglas legales de planilla.
 */
import type { Centimos } from './dinero'
import { calcularPagoDia, type ReglaBono } from './pago'
import type { Fecha, Id, Jaba, ParametrosPago, RegistroHoras, TipoPago, Trabajador } from './tipos'

export interface FilaPreplanilla {
  trabajadorId: Id
  identificador: string
  nombre: string
  tipoPlanillaId: Id
  tipoPago: TipoPago
  jabas: number
  kg: number
  minutos: number
  dias: number
  monto: Centimos
  /** Días con jabas pero sin horas registradas (relevante para jornal y mixto). */
  diasSinHoras: number
}

export interface FilaResumen {
  id: Id
  jabas: number
  kg: number
  trabajadores: number
}

export interface Preplanilla {
  filas: FilaPreplanilla[]
  porFundo: FilaResumen[]
  porLote: FilaResumen[]
  porCentroCosto: FilaResumen[]
  totalJabas: number
  totalKg: number
  totalMonto: Centimos
}

export interface DatosPreplanilla {
  trabajadores: Trabajador[]
  jabas: Jaba[]
  horas: RegistroHoras[]
  parametros: ParametrosPago
  /** Peso promedio por jaba en kg, para estimar kilos. */
  pesoPromedioKg: number
  reglaBono?: ReglaBono
}

const redondearKg = (kg: number) => Math.round(kg * 100) / 100

export function calcularPreplanilla(datos: DatosPreplanilla): Preplanilla {
  const jabasValidas = datos.jabas.filter((j) => !j.anulada)
  const kgDe = (jabas: number) => redondearKg(jabas * datos.pesoPromedioKg)

  // Jabas y minutos por trabajador y día (la meta del mixto es diaria).
  const jabasDia = contarPor(jabasValidas, (j) => `${j.trabajadorId}|${j.fecha}`)
  const minutosDia = new Map<string, number>()
  for (const h of datos.horas) {
    const k = `${h.trabajadorId}|${h.fecha}`
    minutosDia.set(k, (minutosDia.get(k) ?? 0) + h.minutos)
  }

  const filas: FilaPreplanilla[] = []
  for (const t of datos.trabajadores) {
    const dias = new Set<Fecha>()
    for (const k of [...jabasDia.keys(), ...minutosDia.keys()]) {
      const [id, fecha] = k.split('|') as [Id, Fecha]
      if (id === t.id) dias.add(fecha)
    }
    if (dias.size === 0) continue

    let jabas = 0
    let minutos = 0
    let monto = 0
    let diasSinHoras = 0
    for (const fecha of dias) {
      const k = `${t.id}|${fecha}`
      const j = jabasDia.get(k) ?? 0
      const m = minutosDia.get(k) ?? 0
      if (j > 0 && m === 0) diasSinHoras++
      jabas += j
      minutos += m
      monto += calcularPagoDia(
        t.tipoPago,
        { jabas: j, minutos: m },
        datos.parametros,
        datos.reglaBono,
      )
    }

    filas.push({
      trabajadorId: t.id,
      identificador: t.identificador,
      nombre: t.nombre,
      tipoPlanillaId: t.tipoPlanillaId,
      tipoPago: t.tipoPago,
      jabas,
      kg: kgDe(jabas),
      minutos,
      dias: dias.size,
      monto,
      diasSinHoras,
    })
  }
  filas.sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'))

  const resumir = (clave: (j: Jaba) => Id): FilaResumen[] => {
    const grupos = new Map<Id, { jabas: number; trabajadores: Set<Id> }>()
    for (const j of jabasValidas) {
      const id = clave(j)
      const g = grupos.get(id) ?? { jabas: 0, trabajadores: new Set<Id>() }
      g.jabas++
      g.trabajadores.add(j.trabajadorId)
      grupos.set(id, g)
    }
    return [...grupos.entries()]
      .map(([id, g]) => ({
        id,
        jabas: g.jabas,
        kg: kgDe(g.jabas),
        trabajadores: g.trabajadores.size,
      }))
      .sort((a, b) => a.id.localeCompare(b.id))
  }

  const totalJabas = jabasValidas.length
  return {
    filas,
    porFundo: resumir((j) => j.fundoId),
    porLote: resumir((j) => j.loteId),
    porCentroCosto: resumir((j) => j.centroCostoId),
    totalJabas,
    totalKg: kgDe(totalJabas),
    totalMonto: filas.reduce((suma, f) => suma + f.monto, 0),
  }
}

function contarPor<T>(items: T[], clave: (item: T) => string): Map<string, number> {
  const mapa = new Map<string, number>()
  for (const item of items) {
    const k = clave(item)
    mapa.set(k, (mapa.get(k) ?? 0) + 1)
  }
  return mapa
}
