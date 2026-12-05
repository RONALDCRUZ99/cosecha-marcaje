/**
 * Bitácora de eventos: quién hizo qué, desde qué dispositivo y cuándo. Solo se agregan
 * eventos; nunca se editan ni se borran.
 */
import { randomUUID } from 'node:crypto'
import type { EventoLog } from '@compartido/tipos'
import type { Almacen } from '../almacen/almacen'

const COLECCION = 'bitacora'
/** Límite de eventos guardados en la demo (los más antiguos se descartan). */
const MAXIMO = 5000

export type NuevoEvento = Omit<EventoLog, 'id' | 'fechaHora'>

export class Bitacora {
  constructor(
    private readonly almacen: Almacen,
    private readonly reloj: () => Date = () => new Date(),
  ) {}

  async registrar(evento: NuevoEvento): Promise<EventoLog> {
    const completo: EventoLog = {
      id: randomUUID(),
      fechaHora: this.reloj().toISOString(),
      ...evento,
    }
    const eventos = await this.almacen.leer<EventoLog[]>(COLECCION, () => [])
    eventos.push(completo)
    await this.almacen.escribir(COLECCION, eventos.slice(-MAXIMO))
    return completo
  }

  /** Los eventos más recientes primero. */
  async listar(limite = 100): Promise<EventoLog[]> {
    const eventos = await this.almacen.leer<EventoLog[]>(COLECCION, () => [])
    return eventos.slice(-limite).reverse()
  }
}
