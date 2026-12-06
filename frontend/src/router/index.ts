import { createRouter, createWebHistory } from 'vue-router'
import type { Rol } from '@compartido/tipos'
import { useSesion } from '@/stores/sesion'

declare module 'vue-router' {
  interface RouteMeta {
    rol?: Rol
    titulo?: string
    descripcion?: string
    fase?: string
  }
}

const pendiente = (titulo: string, descripcion: string, fase: string) => ({
  titulo,
  descripcion,
  fase,
})

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    {
      path: '/',
      redirect: () => {
        const sesion = useSesion()
        return sesion.activa ? sesion.inicio : '/ingreso'
      },
    },
    {
      path: '/ingreso',
      name: 'ingreso',
      component: () => import('@/vistas/IngresoView.vue'),
      meta: { titulo: 'Ingresar' },
    },
    {
      path: '/campo',
      component: () => import('@/vistas/campo/CampoLayout.vue'),
      meta: { rol: 'campo' },
      children: [
        { path: '', redirect: { name: 'marcar' } },
        {
          path: 'marcar',
          name: 'marcar',
          component: () => import('@/vistas/campo/MarcajeView.vue'),
          meta: { titulo: 'Marcar' },
        },
        {
          path: 'horas',
          name: 'horas',
          component: () => import('@/vistas/campo/CampoPendienteView.vue'),
          meta: pendiente(
            'Horas',
            'Ingreso y salida de cada trabajador de la cuadrilla, con el total del día calculado.',
            'Fase 9',
          ),
        },
        {
          path: 'parte',
          name: 'parte',
          component: () => import('@/vistas/campo/CampoPendienteView.vue'),
          meta: pendiente(
            'Parte diario',
            'Personas y jabas estimadas por lote, para conciliar contra lo escaneado.',
            'Fase 9',
          ),
        },
        {
          path: 'resumen',
          name: 'resumen',
          component: () => import('@/vistas/campo/CampoPendienteView.vue'),
          meta: pendiente(
            'Resumen del día',
            'Jabas por lote y por trabajador, lecturas en cola y lo que falta registrar.',
            'Fase 9',
          ),
        },
      ],
    },
    {
      path: '/admin',
      component: () => import('@/vistas/admin/AdminLayout.vue'),
      meta: { rol: 'admin' },
      children: [
        { path: '', redirect: { name: 'tablero' } },
        {
          path: 'tablero',
          name: 'tablero',
          component: () => import('@/vistas/admin/TableroView.vue'),
          meta: { titulo: 'Tablero' },
        },
        {
          path: 'conciliacion',
          name: 'conciliacion',
          component: () => import('@/vistas/admin/ConciliacionView.vue'),
          meta: { titulo: 'Conciliación' },
        },
        {
          path: 'preplanilla',
          name: 'preplanilla',
          component: () => import('@/vistas/admin/PreplanillaView.vue'),
          meta: { titulo: 'Pre-planilla' },
        },
        {
          path: 'integracion',
          name: 'integracion',
          component: () => import('@/vistas/admin/AdminPendienteView.vue'),
          meta: pendiente(
            'Integración',
            'Mapeador visual de campos con la API de planilla y con el ERP.',
            'Fase 8',
          ),
        },
        {
          path: 'trabajadores',
          name: 'trabajadores',
          component: () => import('@/vistas/admin/TrabajadoresView.vue'),
          meta: { titulo: 'Trabajadores' },
        },
        {
          path: 'configuracion',
          name: 'configuracion',
          component: () => import('@/vistas/admin/ConfiguracionView.vue'),
          meta: { titulo: 'Configuración' },
        },
        {
          path: 'envios',
          name: 'envios',
          component: () => import('@/vistas/admin/EnviosView.vue'),
          meta: { titulo: 'Envíos al ERP' },
        },
        {
          path: 'bitacora',
          name: 'bitacora',
          component: () => import('@/vistas/admin/BitacoraView.vue'),
          meta: { titulo: 'Bitácora' },
        },
        {
          path: 'mas',
          name: 'mas',
          component: () => import('@/vistas/admin/MasView.vue'),
          meta: { titulo: 'Más' },
        },
      ],
    },
    { path: '/:pathMatch(.*)*', redirect: '/' },
  ],
})

router.beforeEach(async (destino) => {
  const sesion = useSesion()
  // Solo en desarrollo: ?demo=campo|admin inicia sesión con el usuario demo (capturas y pruebas).
  const demo = destino.query.demo
  if (
    import.meta.env.DEV &&
    (demo === 'campo' || demo === 'admin') &&
    sesion.usuario?.rol !== demo
  ) {
    await sesion.ingresar(`${demo}.demo`, 'demo2026').catch(() => undefined)
  }
  const rol = destino.matched.find((r) => r.meta.rol)?.meta.rol
  if (!rol) {
    if (destino.name === 'ingreso' && sesion.activa) return sesion.inicio
    return true
  }
  if (!sesion.activa) return { name: 'ingreso', query: { volver: destino.fullPath } }
  // El administrador también puede abrir la interfaz de campo (p. ej. desde el APK).
  if (rol === 'admin' && sesion.usuario?.rol !== 'admin') return sesion.inicio
  return true
})

router.afterEach((destino) => {
  const titulo = destino.meta.titulo
  document.title = titulo ? `${titulo} · PickLog` : 'PickLog'
})

export default router
