import { createRouter, createWebHistory } from 'vue-router'
import type { Rol } from '@compartido/tipos'
import { useSesion } from '@/stores/sesion'
import { enApk } from '@/lector/intentNativo'

declare module 'vue-router' {
  interface RouteMeta {
    rol?: Rol
    titulo?: string
  }
}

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
          path: 'inicio',
          name: 'inicio',
          component: () => import('@/vistas/campo/InicioLaborView.vue'),
          meta: { titulo: 'Inicio de labor' },
        },
        {
          path: 'horas',
          name: 'horas',
          component: () => import('@/vistas/campo/HorasView.vue'),
          meta: { titulo: 'Horas' },
        },
        {
          path: 'parte',
          name: 'parte',
          component: () => import('@/vistas/campo/ParteView.vue'),
          meta: { titulo: 'Parte diario' },
        },
        {
          path: 'resumen',
          name: 'resumen',
          component: () => import('@/vistas/campo/ResumenView.vue'),
          meta: { titulo: 'Mi resumen del día' },
        },
        {
          path: 'lector',
          name: 'lector',
          component: () => import('@/vistas/campo/LectorView.vue'),
          meta: { titulo: 'Lector de este equipo' },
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
          component: () => import('@/vistas/admin/IntegracionView.vue'),
          meta: { titulo: 'Integración' },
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
    {
      // Fotochecks y etiquetas de prueba: los usan campo y administración.
      path: '/imprimir',
      name: 'imprimir',
      component: () => import('@/vistas/ImprimirView.vue'),
      meta: { rol: 'campo', titulo: 'Fotochecks y etiquetas' },
    },
    { path: '/:pathMatch(.*)*', redirect: '/' },
  ],
})

let intentoApk = false

router.beforeEach(async (destino) => {
  const sesion = useSesion()
  // APK de campo: abre en la interfaz de campo con el usuario de la demo (si no hay señal en el
  // primer arranque, queda la pantalla de ingreso con su aviso).
  if (enApk() && !sesion.activa && !intentoApk) {
    intentoApk = true
    await sesion.ingresar('campo.demo', 'demo2026').catch(() => undefined)
    if (sesion.activa && (destino.path === '/' || destino.name === 'ingreso')) return '/campo'
  }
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
