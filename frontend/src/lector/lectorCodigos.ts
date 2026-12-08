/**
 * `lectorCodigos`: una sola entrada de lecturas con fuentes intercambiables, configurables
 * por dispositivo. El motor del marcaje (`@compartido/marcaje`) no sabe de dónde vino cada
 * lectura.
 *
 *  1. Cámara (celular): `BarcodeDetector` del navegador o ZXing (ver `camara.ts`).
 *  2. Teclado / HID («keyboard wedge»): escáneres USB/Bluetooth y la mayoría de PDAs.
 *  3. Intent de Android (APK en PDAs con escáner integrado): el contenedor nativo recibe el
 *     broadcast con la acción y la clave del extra configuradas y lo entrega a la web como
 *     evento `picklog:lectura`. Nada está codificado por marca.
 *  4. Ingreso manual, como respaldo (lo maneja la pantalla).
 */
import { onBeforeUnmount, onMounted } from 'vue'
import { DetectorTeclado } from './detectorTeclado'

export type FuenteLectura = 'camara' | 'teclado' | 'intent' | 'manual' | 'simulador'

export interface ConfigLector {
  teclado: boolean
  camara: boolean
  intent: { activo: boolean; accion: string; extra: string }
  sonido: boolean
  vibracion: boolean
}

export const CONFIG_LECTOR_INICIAL: ConfigLector = {
  teclado: true,
  camara: true,
  intent: { activo: false, accion: 'com.picklog.LECTURA', extra: 'data' },
  sonido: true,
  vibracion: true,
}

const CLAVE = 'picklog:lector'

export function leerConfigLector(): ConfigLector {
  try {
    const guardada = JSON.parse(localStorage.getItem(CLAVE) ?? 'null') as Partial<ConfigLector>
    return guardada
      ? {
          ...CONFIG_LECTOR_INICIAL,
          ...guardada,
          intent: { ...CONFIG_LECTOR_INICIAL.intent, ...guardada.intent },
        }
      : { ...CONFIG_LECTOR_INICIAL }
  } catch {
    return { ...CONFIG_LECTOR_INICIAL }
  }
}

export function guardarConfigLector(c: ConfigLector) {
  try {
    localStorage.setItem(CLAVE, JSON.stringify(c))
  } catch {
    // Sin almacenamiento (modo privado): la configuración dura lo que la sesión.
  }
}

/** Evento que entrega el contenedor nativo (APK) al recibir una lectura por intent. */
export const EVENTO_INTENT = 'picklog:lectura'

/**
 * Escucha las fuentes que no dependen de la pantalla (teclado e intent) mientras el
 * componente esté montado. La cámara y el ingreso manual los abre la pantalla.
 */
export function useLectorCodigos(
  alLeer: (texto: string, fuente: FuenteLectura) => void,
  config: () => ConfigLector = leerConfigLector,
) {
  const detector = new DetectorTeclado()

  function alTeclear(e: KeyboardEvent) {
    if (!config().teclado || e.ctrlKey || e.altKey || e.metaKey) return
    // Mientras se escribe en un campo (ingreso manual, buscador) el teclado es de la persona.
    const destino = e.target as HTMLElement | null
    if (destino?.closest('input, textarea, select, [contenteditable="true"]')) return
    const codigo = detector.tecla(e.key, e.timeStamp || performance.now())
    if (codigo) {
      e.preventDefault()
      alLeer(codigo, 'teclado')
    }
  }

  function alIntent(e: Event) {
    if (!config().intent.activo) return
    const texto = (e as CustomEvent<{ texto?: unknown }>).detail?.texto
    if (typeof texto === 'string' && texto.trim()) alLeer(texto.trim(), 'intent')
  }

  onMounted(() => {
    window.addEventListener('keydown', alTeclear, true)
    window.addEventListener(EVENTO_INTENT, alIntent)
  })
  onBeforeUnmount(() => {
    window.removeEventListener('keydown', alTeclear, true)
    window.removeEventListener(EVENTO_INTENT, alIntent)
  })
}
