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
| Método | Ruta | Acceso |
|---|---|---|
| GET | `/api/salud` | público |
| GET | `/api/auth/usuarios-demo` | público (usuarios y roles, sin claves) |
| POST | `/api/auth/login` | público — `{ usuario, clave, dispositivo? }` → `{ token, expira, usuario }` |
| GET | `/api/auth/yo` | con sesión |
| GET | `/api/admin/datos` | admin — resumen de los datos de trabajo |
| POST | `/api/admin/datos/restaurar` | admin — regenera los datos de ejemplo |
| GET | `/api/admin/bitacora?limite=100` | admin — eventos, lo más reciente primero |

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
- `src/datos/` generador de datos sintéticos con semilla fija.
- `src/log/` bitácora de eventos.
- `src/externos/` APIs externas simuladas (planilla y ERP).
- Próximas fases: `integracion/` (mapeo,
  fuente de planilla, envío al ERP), `registro/`, `reportes/`. Ver `../docs/PLAN.md`.
