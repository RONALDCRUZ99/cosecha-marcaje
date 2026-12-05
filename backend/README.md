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

## Estructura
- `src/auth/` usuarios demo (clave con scrypt), token JWT y control por rol.
- `src/almacen/` colecciones JSON con escritura atómica.
- `src/datos/` generador de datos sintéticos con semilla fija.
- `src/log/` bitácora de eventos.
- Próximas fases: `externos/` (APIs simuladas de planilla y ERP), `integracion/` (mapeo,
  fuente de planilla, envío al ERP), `registro/`, `reportes/`. Ver `../docs/PLAN.md`.
