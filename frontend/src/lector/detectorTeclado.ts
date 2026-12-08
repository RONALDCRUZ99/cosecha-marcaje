/**
 * Escáner «keyboard wedge» (USB, Bluetooth y la mayoría de PDAs): el lector escribe el código
 * como si fuera un teclado y termina con Enter. Se distingue de una persona por la velocidad:
 * un escáner teclea cada carácter en pocos milisegundos; una persona tarda mucho más.
 *
 * Lógica pura: recibe teclas con su instante y devuelve el código cuando lo reconoce.
 */
export interface OpcionesDetector {
  /** Milisegundos máximos entre dos caracteres para considerarlos del escáner. */
  maxEntreTeclas: number
  /** Largo mínimo de un código válido. */
  largoMinimo: number
  /** Teclas que terminan la lectura (la mayoría de escáneres usa Enter; algunos Tab). */
  terminadores: string[]
}

export const OPCIONES_DETECTOR: OpcionesDetector = {
  maxEntreTeclas: 50,
  largoMinimo: 4,
  terminadores: ['Enter', 'Tab'],
}

export class DetectorTeclado {
  private buffer = ''
  private ultima = -Infinity

  constructor(private readonly opciones: OpcionesDetector = OPCIONES_DETECTOR) {}

  /**
   * Procesa una tecla (`KeyboardEvent.key`) pulsada en el instante `t` (ms).
   * Devuelve el código leído cuando llega el terminador y la ráfaga fue de escáner.
   */
  tecla(key: string, t: number): string | null {
    const pausa = t - this.ultima
    this.ultima = t

    if (this.opciones.terminadores.includes(key)) {
      const codigo = this.buffer
      this.buffer = ''
      // El terminador también debe llegar rápido: una persona que escribió y pulsó Enter no
      // es el escáner.
      if (codigo.length >= this.opciones.largoMinimo && pausa <= this.opciones.maxEntreTeclas) {
        return codigo
      }
      return null
    }

    if (key.length !== 1) return null // Shift, flechas, etc.: no forman parte del código.
    // Una pausa larga indica que empezó otra ráfaga (o que tecleaba una persona).
    this.buffer = pausa > this.opciones.maxEntreTeclas ? key : this.buffer + key
    return null
  }

  reiniciar() {
    this.buffer = ''
    this.ultima = -Infinity
  }
}
