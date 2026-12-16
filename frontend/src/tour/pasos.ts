/**
 * Recorrido guiado de un minuto por rol, para quien llega desde el portafolio. Cada paso abre
 * una pantalla y señala una pieza con un anillo. Si la pieza no está (p. ej. falta elegir el
 * lugar de trabajo), el paso se muestra igual, sin anillo.
 *
 * `selector` apunta a clases que ya existen en las pantallas; si cambian, la prueba de
 * `pasos.spec.ts` no lo detecta: revisar el recorrido al rediseñar una pantalla.
 */
import type { Rol } from '@compartido/tipos'

export interface PasoTour {
  ruta: string
  selector: string
  titulo: string
  texto: string
}

export const PASOS: Record<Rol, PasoTour[]> = {
  admin: [
    {
      ruta: 'tablero',
      selector: 'main .cifras',
      titulo: 'El día, de un vistazo',
      texto:
        'Jabas, kilos, trabajadores y monto referencial de lo que la cuadrilla escaneó hoy. Todo con datos sintéticos de demostración.',
    },
    {
      ruta: 'conciliacion',
      selector: 'main .cifras',
      titulo: 'Escaneado contra el parte',
      texto:
        'Cada lote se compara con el parte del encargado. Lo que se sale de la tolerancia queda en «Revisar».',
    },
    {
      ruta: 'preplanilla',
      selector: 'main section.acciones',
      titulo: 'Pre-planilla referencial',
      texto:
        'Monto por trabajador según su forma de pago. «Enviar a reporte» guarda una foto del período; se exporta a CSV, Excel o PDF.',
    },
    {
      ruta: 'envios',
      selector: 'main section.bloque',
      titulo: 'Envío al ERP',
      texto:
        'Cada reporte viaja en el formato que espera el ERP, con clave única: un reintento nunca duplica el envío.',
    },
    {
      ruta: 'integracion',
      selector: 'main .mapeo',
      titulo: 'Se adapta a su API, sin programar',
      texto:
        'Los campos de la API se unen con líneas y el semáforo valida los tipos. Pruebe «Publicar la versión 2» al pie: la API cambia y el mapeador lo detecta.',
    },
    {
      ruta: 'bitacora',
      selector: 'main section.bloque',
      titulo: 'Quién hizo qué',
      texto:
        'Ingresos, lecturas rechazadas, anulaciones, reportes y envíos quedan registrados. Para ver la otra mitad, abra la interfaz de campo.',
    },
  ],
  campo: [
    {
      ruta: 'inicio',
      selector: '.ruta',
      titulo: 'Dónde se trabaja hoy',
      texto:
        'Fundo, lote, centro de costo, actividad y labor: una pregunta por pantalla. Queda fijo en cada jaba que se escanee.',
    },
    {
      ruta: 'marcar',
      selector: '.conexion',
      titulo: 'Funciona sin señal',
      texto:
        'Cada lectura se guarda primero en el equipo y se envía sola cuando hay señal. Aquí se ve cuánto falta enviar.',
    },
    {
      ruta: 'marcar',
      selector: '.demo',
      titulo: 'Fotocheck, luego sus jabas',
      texto:
        'Con una PDA o un escáner USB/Bluetooth se lee sin tocar la pantalla; también con la cámara. Sin escáner, «Simular una lectura» hace la prueba.',
    },
    {
      ruta: 'horas',
      selector: '.comun',
      titulo: 'Horas de la cuadrilla',
      texto:
        'Ingreso y salida de cada trabajador; el total se calcula solo. Un horario común se aplica a todos de una vez.',
    },
    {
      ruta: 'resumen',
      selector: '.envio',
      titulo: 'Mi resumen del día',
      texto:
        'Lo registrado hoy, lo que falta enviar y lo que el servidor rechazó. Desde aquí: el lector del equipo y fotochecks para imprimir.',
    },
  ],
}
