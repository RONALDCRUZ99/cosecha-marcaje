/**
 * Lectura con la cámara del celular. Usa `BarcodeDetector` cuando el navegador lo trae
 * (Chrome en Android) y, si no, ZXing, que se carga solo cuando se abre la cámara.
 * Lee QR (fotochecks y etiquetas de jaba) y Code 128 (etiquetas impresas en otros sistemas).
 */
type Detener = () => void

interface DetectorNativo {
  detect(fuente: HTMLVideoElement): Promise<{ rawValue: string }[]>
}
interface ConstructorDetector {
  new (opciones: { formats: string[] }): DetectorNativo
  getSupportedFormats(): Promise<string[]>
}

const FORMATOS = ['qr_code', 'code_128']

export function camaraDisponible(): boolean {
  return typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getUserMedia
}

/**
 * Enciende la cámara trasera en `video` y llama a `alLeer` con cada código. Un mismo código
 * no se repite antes de `pausaMs` (la cámara lo ve muchas veces por segundo).
 */
export async function iniciarCamara(
  video: HTMLVideoElement,
  alLeer: (texto: string) => void,
  pausaMs = 1500,
): Promise<Detener> {
  let ultimo = ''
  let instante = 0
  const entregar = (texto: string) => {
    const ahora = performance.now()
    if (texto === ultimo && ahora - instante < pausaMs) return
    ultimo = texto
    instante = ahora
    alLeer(texto)
  }

  const Nativo = (globalThis as { BarcodeDetector?: ConstructorDetector }).BarcodeDetector
  const soportados = Nativo ? await Nativo.getSupportedFormats().catch(() => []) : []
  const formatos = FORMATOS.filter((f) => soportados.includes(f))

  if (Nativo && formatos.length) {
    const flujo = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: { ideal: 'environment' } },
      audio: false,
    })
    video.srcObject = flujo
    await video.play()
    const detector = new Nativo({ formats: formatos })
    let activo = true
    const ciclo = async () => {
      if (!activo) return
      try {
        if (video.readyState >= 2) {
          for (const c of await detector.detect(video)) entregar(c.rawValue)
        }
      } catch {
        // Un cuadro que no se pudo analizar no detiene la lectura.
      }
      setTimeout(() => void ciclo(), 150)
    }
    void ciclo()
    return () => {
      activo = false
      for (const pista of flujo.getTracks()) pista.stop()
      video.srcObject = null
    }
  }

  // Respaldo: ZXing (cualquier navegador con cámara).
  const { BrowserMultiFormatReader } = await import('@zxing/browser')
  const lector = new BrowserMultiFormatReader()
  const controles = await lector.decodeFromConstraints(
    { video: { facingMode: { ideal: 'environment' } }, audio: false },
    video,
    (resultado) => {
      if (resultado) entregar(resultado.getText())
    },
  )
  return () => controles.stop()
}
