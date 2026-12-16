/**
 * Puente con el plugin nativo `LectorIntent` del APK (PDAs con escáner integrado). En el
 * navegador no hace nada. En el APK registra el receptor con la acción y la clave del extra
 * configuradas en el equipo, y convierte cada lectura en el evento `picklog:lectura` que ya
 * escucha `useLectorCodigos`: el resto de la app no sabe que vino de un intent.
 */
import { Capacitor, registerPlugin, type PluginListenerHandle } from '@capacitor/core'
import { EVENTO_INTENT, leerConfigLector, type ConfigLector } from './lectorCodigos'

interface LectorIntentPlugin {
  configurar(opciones: { activo: boolean; accion: string; extra: string }): Promise<{
    activo: boolean
  }>
  addListener(
    evento: 'lectura',
    escuchar: (dato: { texto: string }) => void,
  ): Promise<PluginListenerHandle>
}

export const enApk = () => Capacitor.isNativePlatform()

const LectorIntent = registerPlugin<LectorIntentPlugin>('LectorIntent')
let escucha: Promise<PluginListenerHandle> | null = null

/** Aplica la configuración del intent (al abrir la app y cada vez que se cambia). */
export async function configurarIntent(config: ConfigLector = leerConfigLector()) {
  if (!enApk()) return false
  escucha ??= LectorIntent.addListener('lectura', ({ texto }) => {
    window.dispatchEvent(new CustomEvent(EVENTO_INTENT, { detail: { texto } }))
  })
  try {
    const r = await LectorIntent.configurar({
      activo: config.intent.activo,
      accion: config.intent.accion,
      extra: config.intent.extra,
    })
    return r.activo
  } catch {
    return false
  }
}
