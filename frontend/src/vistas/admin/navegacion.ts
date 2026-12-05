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

/** Secciones del panel admin. `principal` = aparecen en la barra inferior del celular. */
export const secciones = [
  { nombre: 'tablero', texto: 'Tablero', icono: ChartNoAxesCombined, principal: true },
  { nombre: 'conciliacion', texto: 'Conciliación', icono: GitCompareArrows, principal: true },
  { nombre: 'preplanilla', texto: 'Pre-planilla', icono: ReceiptText, principal: true },
  { nombre: 'integracion', texto: 'Integración', icono: Workflow, principal: true },
  { nombre: 'trabajadores', texto: 'Trabajadores', icono: Users, principal: false },
  { nombre: 'envios', texto: 'Envíos al ERP', icono: Send, principal: false },
  { nombre: 'bitacora', texto: 'Bitácora', icono: ScrollText, principal: false },
  { nombre: 'configuracion', texto: 'Configuración', icono: Settings2, principal: false },
] as const
