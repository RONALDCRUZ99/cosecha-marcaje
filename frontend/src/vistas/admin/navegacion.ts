import {
  ChartNoAxesCombined,
  GitCompareArrows,
  ReceiptText,
  ScrollText,
  Send,
  Settings2,
  Users,
  Workflow,
} from 'lucide-vue-next'

/**
 * Secciones del panel admin. `principal` = aparecen en la barra inferior del celular, con su
 * etiqueta `corta` (la barra tiene unos 65 px por pestaña a 360 px de ancho).
 */
export const secciones = [
  {
    nombre: 'tablero',
    texto: 'Tablero',
    corta: 'Tablero',
    icono: ChartNoAxesCombined,
    principal: true,
  },
  {
    nombre: 'conciliacion',
    texto: 'Conciliación',
    corta: 'Cuadre',
    icono: GitCompareArrows,
    principal: true,
  },
  {
    nombre: 'preplanilla',
    texto: 'Pre-planilla',
    corta: 'Planilla',
    icono: ReceiptText,
    principal: true,
  },
  { nombre: 'envios', texto: 'Envíos al ERP', corta: 'Envíos', icono: Send, principal: true },
  {
    nombre: 'trabajadores',
    texto: 'Trabajadores',
    corta: 'Trabajadores',
    icono: Users,
    principal: false,
  },
  {
    nombre: 'integracion',
    texto: 'Integración',
    corta: 'Integración',
    icono: Workflow,
    principal: false,
  },
  { nombre: 'bitacora', texto: 'Bitácora', corta: 'Bitácora', icono: ScrollText, principal: false },
  {
    nombre: 'configuracion',
    texto: 'Configuración',
    corta: 'Configuración',
    icono: Settings2,
    principal: false,
  },
] as const
