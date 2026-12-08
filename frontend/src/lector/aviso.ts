/**
 * Aviso sonoro y por vibración de cada lectura: se oye y se siente con el celular en el
 * bolsillo o con guantes. Cada resultado tiene su propio patrón, no solo su propio tono.
 */
export type TipoAviso = 'trabajador' | 'jaba' | 'repetida' | 'rechazo'

const PATRONES: Record<
  TipoAviso,
  { tonos: [number, number][]; onda: OscillatorType; vibrar: number[] }
> = {
  // [frecuencia Hz, duración ms]
  trabajador: {
    tonos: [
      [660, 90],
      [990, 120],
    ],
    onda: 'sine',
    vibrar: [60, 40, 60],
  },
  jaba: { tonos: [[1046, 80]], onda: 'sine', vibrar: [40] },
  repetida: {
    tonos: [
      [523, 70],
      [523, 70],
    ],
    onda: 'triangle',
    vibrar: [30, 60, 30],
  },
  rechazo: { tonos: [[196, 320]], onda: 'square', vibrar: [250] },
}

let contexto: AudioContext | null = null

function audio(): AudioContext | null {
  try {
    contexto ??= new AudioContext()
    if (contexto.state === 'suspended') void contexto.resume()
    return contexto
  } catch {
    return null
  }
}

export function avisar(tipo: TipoAviso, opciones: { sonido: boolean; vibracion: boolean }) {
  const p = PATRONES[tipo]
  if (opciones.vibracion && typeof navigator !== 'undefined' && 'vibrate' in navigator) {
    navigator.vibrate(p.vibrar)
  }
  if (!opciones.sonido) return
  const ctx = audio()
  if (!ctx) return
  let t = ctx.currentTime
  for (const [frecuencia, ms] of p.tonos) {
    const osc = ctx.createOscillator()
    const vol = ctx.createGain()
    osc.type = p.onda
    osc.frequency.value = frecuencia
    // Entrada y salida cortas para que no «chasquee».
    vol.gain.setValueAtTime(0.0001, t)
    vol.gain.exponentialRampToValueAtTime(0.25, t + 0.01)
    vol.gain.exponentialRampToValueAtTime(0.0001, t + ms / 1000)
    osc.connect(vol).connect(ctx.destination)
    osc.start(t)
    osc.stop(t + ms / 1000 + 0.02)
    t += ms / 1000 + 0.05
  }
}
