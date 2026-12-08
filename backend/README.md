# backend

Node + TypeScript + [Hono](https://hono.dev). Intermediario entre la API de planilla y la API
del ERP, sin motor de base de datos (estado de trabajo en archivos JSON).

```
npm install
npm run dev        # http://localhost:8787 (genera datos de ejemplo la primera vez)
npm test
npm run build && npm start
```

Variables de entorno: ver `.env.example` (todas tienen valor por defecto en desarrollo;
`SECRETO_TOKEN` es obligatorio en producción).

## Rutas actuales
El contrato completo está en **`GET /api/openapi.json`** (OpenAPI 3.1). Resumen:

| Método | Ruta | Acceso |
|---|---|---|
| GET | `/api/salud` | público |
| GET | `/api/auth/usuarios-demo` | público (usuarios y roles, sin claves) |
| POST | `/api/auth/login` | público — `{ usuario, clave, dispositivo? }` → `{ token, expira, usuario }` |
| GET | `/api/auth/yo` | con sesión |
| GET | `/api/catalogos` | con sesión — fundos, lotes, centros de costo, actividades, labores |
| GET | `/api/trabajadores` | con sesión — trabajadores homologados y filtrados |
| GET | `/api/campo/configuracion` | campo o admin — patrones de lectura, meta del día y fecha del servidor |
| POST | `/api/campo/lotes` | campo o admin — jabas, horas, partes, anulaciones y eventos (idempotente por `idLote` y por id de jaba) |
| POST | `/api/admin/jabas/{id}/anular` | admin — con motivo |
| GET | `/api/admin/tablero?fecha` | admin — totales, por hora, por día, por fundo/lote, alertas |
| GET / PUT | `/api/admin/configuracion` | admin — tarifas, meta, bono, peso, tolerancia, patrones (422 con errores por campo) |
| GET | `/api/admin/conciliacion?desde&hasta` | admin |
| GET | `/api/admin/preplanilla?desde&hasta` | admin |
| GET / POST | `/api/admin/reportes` | admin — "Enviar a reporte": foto del período (no se cruzan reportes vigentes) |
| POST | `/api/admin/reportes/{id}/anular` | admin — solo si no fue enviado |
| POST | `/api/admin/reportes/{id}/enviar` | admin — envía al ERP o reintenta |
| GET | `/api/admin/envios` | admin — historial de envíos |
| GET / PUT | `/api/admin/integracion/erp` | admin — conexión con el ERP (token enmascarado) |
| POST | `/api/admin/integracion/erp/explorar` | admin — contrato del ERP y sugerencias |
| GET | `/api/admin/datos` | admin — resumen de los datos de trabajo |
| POST | `/api/admin/datos/restaurar` | admin — regenera los datos de ejemplo |
| GET | `/api/admin/bitacora?limite=100` | admin — eventos, lo más reciente primero |
| GET / PUT | `/api/admin/integracion/planilla` | admin — conexión (secretos enmascarados), recursos, filtros |
| POST | `/api/admin/integracion/planilla/explorar` | admin — `{ destino }`: muestra, esquema deducido, cambios y sugerencias |
| POST | `/api/admin/integracion/planilla/sincronizar` | admin — descarga, homologa, filtra y guarda |
| GET | `/api/admin/integracion/planilla/resultado` | admin — última sincronización |
| GET | `/api/admin/integracion/perfiles[/:id]` | admin — perfiles de mapeo (y su semáforo) |
| PUT | `/api/admin/integracion/perfiles/:id` | admin — guarda relaciones (422 si hay errores); en la salida, también el contrato del ERP |
| POST | `/api/admin/integracion/perfiles/:id/vista-previa` | admin — aplica relaciones (guardadas o no) a la muestra; en la salida, al último reporte |
| GET / PUT | `/api/admin/integracion/simulacion` | admin — solo demo: la API de planilla publica la versión 1 o 2 (campo renombrado y tipo cambiado) |

Usuarios demo: ver `../CREDENCIALES-DEMO.md`.

## APIs externas SIMULADAS
Viven en este servidor solo por comodidad de la demo. Imitan sistemas de **otra empresa**:
otros nombres de campo, otros códigos, otra autenticación y otro formato de error. Tienen
latencia (300–800 ms) y caídas ocasionales (5 %); la cabecera `X-Simular-Error: 503` fuerza
una caída para mostrar reintentos.

| Método | Ruta | Autenticación |
|---|---|---|
| GET | `/externo/planilla/v1/personal?pagina=1&tamanio=50` | `X-Api-Key` |
| GET | `/externo/planilla/v1/catalogos/{fundos,lotes,centros-costo,actividades,labores,tipos-planilla}` | `X-Api-Key` |
| GET | `/externo/erp/v1/esquema` | pública (JSON Schema de lo que el ERP espera) |
| POST | `/externo/erp/v1/partes-cosecha` | `Authorization: Bearer` + `Idempotency-Key` |
| GET | `/externo/erp/v1/partes-cosecha/{acuse}` | `Authorization: Bearer` |

- **Planilla**: trae a todo el personal (52 personas: 40 de cosecha + 12 de poda y riego),
  con `IdCodigoTrabajador`, `NroDocumento`, `EstadoLaboral` (`A`/`C`/`V`),
  `ModalidadPago`, `CodPlanilla`, `FechaIngreso` en `DD/MM/AAAA`. Filtrar y homologar es
  trabajo de nuestro backend.
- **ERP**: valida el contrato y responde `201` con acuse, `422` con la lista de campos que
  fallan, `409` si se reutiliza una `Idempotency-Key` con otro contenido, y `200` con
  `Duplicado: true` si es un reintento del mismo envío.

Claves de demo: ver `.env.example`.

## Estructura
- `src/auth/` usuarios demo (clave con scrypt), token JWT y control por rol.
- `src/almacen/` colecciones JSON con escritura atómica.
- `src/datos/` generador de datos sintéticos con semilla fija, repositorio y validación de
  la configuración de cosecha.
- `src/log/` bitácora de eventos.
- `src/externos/` APIs externas simuladas (planilla y ERP).
- `src/integracion/` cliente HTTP configurable (autenticación, paginación, reintentos),
  perfiles de mapeo y fuente de planilla (sincronización con detección de cambios).
- `src/rutas/` rutas de la integración (`integracion.ts`) y de la operación: campo, tablero,
  configuración, reportes y envíos (`operacion.ts`).
- El motor de mapeo vive en `../compartido/src/mapeo/` (lo usa también el frontend).
- `src/registro/` recepción desde los dispositivos (validación completa en el servidor,
  idempotencia, anulaciones).
- `src/reportes/` conciliación, pre-planilla, reportes (foto del período) y tablero del día.
- `src/integracion/destinoErp.ts` envío al ERP: lee el contrato, detecta cambios, mapea con
  el perfil de salida y envía con clave de idempotencia estable y reintentos.

## Reglas por defecto (pendientes de confirmar con el negocio)
- Anular una jaba exige motivo; el usuario de campo solo anula las suyas, el admin cualquiera.
- Un día incluido en un reporte enviado al ERP queda cerrado: no se anulan sus jabas ni el
  reporte.
- Si un trabajador cosechó en dos centros de costo el mismo día, sus horas y su monto se
  reparten en proporción a las jabas de cada uno.
