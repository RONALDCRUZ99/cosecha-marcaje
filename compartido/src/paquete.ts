/**
 * Paquete de cosecha: lo que se envía al ERP, en NUESTRO formato neutro. El perfil de salida
 * lo transforma después al contrato del ERP que tenga la empresa.
 *
 * Una línea por trabajador, día, centro de costo y labor. Las horas y el monto del día se
 * reparten entre las líneas del mismo trabajador y día en proporción a sus jabas (casi
 * siempre hay una sola línea por día), sin perder ni un minuto ni un céntimo.
 */
import type { Centimos } from './dinero'
import { calcularPagoDia, type ReglaBono } from './pago'
import type { Fecha, Id, Jaba, ParametrosPago, RegistroHoras, Trabajador } from './tipos'

export interface LineaPaquete {
  trabajadorId: Id
  fecha: Fecha
  centroCostoId: Id
  laborId: Id
  jabas: number
  minutos: number
  monto: Centimos
}

export interface PaqueteCosecha {
  id: string
  /** Fecha de proceso (último día del reporte). */
  fecha: Fecha
  empresaId: Id
  desde: Fecha
  hasta: Fecha
  detalle: LineaPaquete[]
}

export interface DatosPaquete {
  id: string
  empresaId: Id
  desde: Fecha
  hasta: Fecha
  trabajadores: Trabajador[]
  jabas: Jaba[]
  horas: RegistroHoras[]
  parametros: ParametrosPago
  reglaBono?: ReglaBono
}

export interface ResultadoPaquete {
  paquete: PaqueteCosecha
  /** Días con horas pero sin jabas: no tienen centro de costo y no se pueden enviar. */
  advertencias: string[]
}

export function armarPaquete(datos: DatosPaquete): ResultadoPaquete {
  const enRango = (fecha: Fecha) => fecha >= datos.desde && fecha <= datos.hasta
  const jabas = datos.jabas.filter((j) => !j.anulada && enRango(j.fecha))
  const porTrabajador = new Map(datos.trabajadores.map((t) => [t.id, t]))
  const advertencias: string[] = []

  // jabas por trabajador+día, y dentro por centro de costo+labor
  const dias = new Map<string, Map<string, number>>()
  for (const j of jabas) {
    const dia = `${j.trabajadorId}|${j.fecha}`
    const grupos = dias.get(dia) ?? new Map<string, number>()
    const grupo = `${j.centroCostoId}|${j.laborId}`
    grupos.set(grupo, (grupos.get(grupo) ?? 0) + 1)
    dias.set(dia, grupos)
  }
  const minutosDia = new Map<string, number>()
  for (const h of datos.horas) {
    if (!enRango(h.fecha)) continue
    const dia = `${h.trabajadorId}|${h.fecha}`
    minutosDia.set(dia, (minutosDia.get(dia) ?? 0) + h.minutos)
    if (!dias.has(dia)) {
      advertencias.push(`${h.trabajadorId} tiene horas el ${h.fecha} pero ninguna jaba`)
    }
  }

  const detalle: LineaPaquete[] = []
  for (const [dia, grupos] of dias) {
    const [trabajadorId, fecha] = dia.split('|') as [Id, Fecha]
    const trabajador = porTrabajador.get(trabajadorId)
    if (!trabajador) {
      advertencias.push(`${trabajadorId} tiene jabas el ${fecha} pero no está en la planilla`)
      continue
    }
    const claves = [...grupos.keys()].sort()
    const cantidades = claves.map((k) => grupos.get(k) as number)
    const jabasDia = cantidades.reduce((a, b) => a + b, 0)
    const minutos = minutosDia.get(dia) ?? 0
    const monto = calcularPagoDia(
      trabajador.tipoPago,
      { jabas: jabasDia, minutos },
      datos.parametros,
      datos.reglaBono,
    )
    const minutosReparto = repartir(minutos, cantidades)
    const montoReparto = repartir(monto, cantidades)
    claves.forEach((clave, i) => {
      const [centroCostoId, laborId] = clave.split('|') as [Id, Id]
      detalle.push({
        trabajadorId,
        fecha,
        centroCostoId,
        laborId,
        jabas: cantidades[i] as number,
        minutos: minutosReparto[i] as number,
        monto: montoReparto[i] as number,
      })
    })
  }
  detalle.sort(
    (a, b) =>
      a.fecha.localeCompare(b.fecha) ||
      a.trabajadorId.localeCompare(b.trabajadorId) ||
      a.centroCostoId.localeCompare(b.centroCostoId),
  )

  return {
    paquete: {
      id: datos.id,
      fecha: datos.hasta,
      empresaId: datos.empresaId,
      desde: datos.desde,
      hasta: datos.hasta,
      detalle,
    },
    advertencias,
  }
}

/**
 * Reparte un entero en partes proporcionales a los pesos, con el método del mayor resto:
 * la suma de las partes es exactamente el total.
 */
export function repartir(total: number, pesos: number[]): number[] {
  const suma = pesos.reduce((a, b) => a + b, 0)
  if (pesos.length === 0) return []
  if (suma === 0) return pesos.map((_, i) => (i === 0 ? total : 0))
  const exactas = pesos.map((p) => (total * p) / suma)
  const partes = exactas.map(Math.floor)
  let faltante = total - partes.reduce((a, b) => a + b, 0)
  const orden = exactas
    .map((e, i) => ({ i, resto: e - Math.floor(e) }))
    .sort((a, b) => b.resto - a.resto || a.i - b.i)
  for (const { i } of orden) {
    if (faltante <= 0) break
    partes[i] = (partes[i] as number) + 1
    faltante--
  }
  return partes
}
