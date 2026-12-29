# PickLog — resumen de lo desarrollado

> Estado al 2026-12-17. Detalle por fases en [`PLAN.md`](PLAN.md).

**Qué es:** marcaje de cosecha por jabas (QR del trabajador + SKU de jabas) que alimenta una
pre-planilla **referencial** y se envía al ERP. Demo 01 de la suite *Soluciones para
agroindustrias*, con datos sintéticos (clean room) y licencia MIT.

- Demo web: https://picklog.onrender.com
- APK: Releases del repo `RONALDCRUZ99/cosecha-marcaje`
- Usuarios demo: `admin.demo` y `campo.demo` (ver `CREDENCIALES-DEMO.md`)

## Lo construido

| Pieza | Qué tiene |
|---|---|
| **Dominio** (`compartido/`) | Motor de lecturas del marcaje, pagos por día (destajo, jornal, mixto), horas con cruce de medianoche, conciliación con tolerancia, pre-planilla y motor de mapeo. TypeScript puro; montos en céntimos enteros. |
| **Backend** (`backend/`) | Node + Hono, sin base de datos (archivos JSON). Usuarios demo con rol, datos sintéticos con semilla, bitácora, ingesta de planilla con perfiles de mapeo, recepción idempotente de lotes del campo, envío al ERP con clave única, reintentos y estados. OpenAPI en `/api/openapi.json`. |
| **APIs externas simuladas** | Planilla y ERP con nombres de campo propios, autenticación, latencia y caídas simuladas; se consumen por HTTP como si fueran reales. |
| **Web admin** (`frontend/`) | Tablero del día, conciliación, pre-planilla con exportación, envíos al ERP, trabajadores, configuración e **Integraciones**: mapeador visual estilo Power BI (Vue Flow) con sugerencias, semáforo de tipos, transformaciones, equivalencias de valores y aviso si la API cambia. |
| **Campo** (web móvil y APK) | Inicio de labor (fundo → lote → centro de costo → actividad → labor), marcaje en una sola ventana, horas, parte diario, resumen del día y cola sin conexión. Lector único `lectorCodigos`: cámara, escáner teclado/HID, intent de PDA configurable e ingreso manual. Fotochecks y etiquetas imprimibles en `/imprimir`. |
| **APK Android** | Capacitor 8 con plugin nativo `LectorIntent`; se compila en GitHub Actions y un tag `v*` crea la Release. |
| **Diseño** | Sistema propio «App de consumo cálida» (`DESIGN.md`), revisado con Impeccable en cada fase. |
| **Calidad y despliegue** | CI con un job por carpeta (lint, tipos, pruebas); 22 archivos de pruebas. Un solo servicio Docker publicado en Render. Tour corto por rol. |

## Pendiente

- Probar el APK en equipos reales: celular (cámara), PDA (intent) y escáner Bluetooth.
- Video del flujo completo (campo → admin → conciliación → pre-planilla → ERP).
- Enlaces en el caso del CMS del portafolio y material para la página de producto.
- Decisiones de negocio abiertas: intervalo máximo entre QR y jabas, SKU ya registrado para
  otro trabajador u otro día, y quién puede eliminar jabas.
