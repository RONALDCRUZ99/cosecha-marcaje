# Despliegue de PickLog

Estado: **publicado en Render (plan gratuito)** desde 2026-12-15:
**https://picklog.onrender.com**. Se actualiza solo con cada push a `main`. Este documento
reúne la investigación de opciones y los pasos.

## Qué hay que alojar

Un solo servicio Node (Hono) que entrega:
- la API de PickLog (`/api/...`);
- las APIs externas **simuladas** de planilla y ERP (`/externo/...`), que el propio backend
  consume por HTTP;
- la web compilada (`frontend/dist`), en la misma dirección: sin CORS ni URL aparte para la API.

No hay motor de base de datos: el estado de trabajo son archivos JSON (`DIR_DATOS`). Si el
disco no es permanente, al reiniciarse el servicio vuelven los **datos de ejemplo** (se
generan solos al arrancar). Para una demo pública eso es una ventaja: se limpia sola.

Archivos listos en [`despliegue/`](../despliegue):
- `Dockerfile`: imagen multi-etapa (web + backend → imagen final con usuario sin privilegios
  y `HEALTHCHECK` en `/api/salud`). El CI la construye y la prueba en cada push (job `imagen`).
- `Dockerfile.dockerignore`: lo que no entra a la imagen.
- `render.yaml`: blueprint de Render (plan gratuito, `SECRETO_TOKEN` generado).

Variables (ver `backend/.env.example`): `SECRETO_TOKEN` (obligatoria, 32+ caracteres),
`DIR_WEB` y `DIR_DATOS` (ya fijadas en la imagen), `PORT`/`PUERTO` (el proveedor fija `PORT`).

## Opciones investigadas (diciembre de 2026)

| Opción | Costo | Cambios al código | A favor | En contra |
|---|---|---|---|---|
| **Render, plan gratuito** (Docker) | US$ 0 | Ninguno (listo) | Un solo servicio; despliegue automático desde GitHub; 750 h/mes. | Duerme tras 15 min sin tráfico: el primer acceso tarda ~1 min. Disco no permanente: vuelven los datos de ejemplo al reiniciar. |
| **Railway / Fly.io** | ~US$ 5/mes o créditos de prueba; piden tarjeta | Ninguno (misma imagen) | Disco permanente (volumen) y sin dormir. | Costo mensual. |
| **AWS (plan Free para cuentas nuevas)** | Créditos de US$ 100–200 por un tiempo limitado; Lambda tiene una cuota gratuita permanente | EC2: ninguno (misma imagen). Lambda: adaptar el almacén a DynamoDB o S3. | Proveedor estándar de la industria. | Los créditos se acaban: no sirve como alojamiento permanente gratis de un portafolio. EC2 exige administrar el servidor y vigilar costos (p. ej. NAT o IP pública). |
| **Cloudflare Workers (gratis)** | US$ 0 (100 000 solicitudes al día) | Medianos: almacén sobre Durable Objects (SQLite) o D1 en vez de archivos; las APIs simuladas se llaman en proceso en lugar de por HTTP a sí mismo; revisar el costo de `scrypt` en el ingreso. | No duerme; red global; Hono corre nativo y `node:crypto` (scrypt, createHash) está soportado con `nodejs_compat`. | El tope de CPU del plan gratuito (10 ms por solicitud) es justo para el ingreso con scrypt y para sincronizar la planilla; KV solo admite 1 000 escrituras al día. Requiere una versión del backend para Workers. |
| Vercel (solo) | US$ 0 | Grandes | Ya se usa para otros sitios. | Las funciones no conservan archivos: no sirve tal cual para este backend. Sí podría alojar solo la web. |

Notas de la investigación:
- AWS: desde el 15 de julio de 2025, las cuentas nuevas eligen plan Free o Paid, con
  US$ 100 de crédito más hasta US$ 100 por actividades. Las fuentes no coinciden en la
  duración del plan Free (6 o 12 meses): verificar en la documentación oficial antes de
  decidir. Lambda mantiene 1 millón de solicitudes al mes gratis.
- Cloudflare: los números de los límites gratuitos vienen sobre todo de blogs y algunos no
  coinciden (consultas por invocación en D1, solicitudes de Durable Objects): confirmar en
  las páginas oficiales de límites.
- Render: confirmado en su documentación oficial (duerme a los 15 min, sistema de archivos
  efímero, 750 horas al mes). Sus planes cambiaron en 2026; revisar el ancho de banda
  incluido.

Fuentes:
- [AWS Builder Center — The $0 AWS account in 2026](https://builder.aws.com/content/3Kkt4kNiDSUnO3n6db2weSNubzE/the-dollar0-aws-account-in-2026-free-plan-credits-guardrails)
- [What Changed in the AWS Free Tier for 2026](https://tech-insider.org/au/what-changed-in-the-aws-free-tier-for-2026/)
- [AWS Free Tier (2026): $200 Credits, the 6-Month Free Plan](https://www.techplained.com/aws-free-tier-guide)
- [Cloudflare Workers — Node.js crypto](https://developers.cloudflare.com/workers/runtime-apis/nodejs/crypto/)
- [Cloudflare Workers Free Plan Limits, Measured](https://dev.to/devopsdaily/cloudflare-workers-free-plan-limits-measured-1phj)
- [Cloudflare Workers free tier: 100,000 requests a day, 10 ms of CPU](https://gregale.dev/articles/cloudflare-workers-free-tier-limits)
- [Render — Deploy for Free](https://render.com/docs/free)
- [Render — Do Render apps sleep or have cold starts?](https://render.com/articles/do-render-apps-sleep-or-have-cold-starts)

## Recomendación

1. **Ahora: Render gratuito** con la imagen ya preparada. No requiere cambios ni tarjeta, y
   la «auto-limpieza» de los datos le conviene a una demo pública. Para la espera del primer
   acceso, la página del portafolio puede avisar «la demo despierta en unos segundos».
2. **Si la demo necesita estar siempre despierta** o conservar datos: Railway o Fly.io con la
   misma imagen (solo cambia el proveedor).
3. **Cloudflare Workers** queda como evolución si se busca costo cero sin dormir: el
   almacén ya está detrás de una interfaz (`Almacen`), así que el cambio se concentra en un
   adaptador nuevo y en llamar las APIs simuladas en proceso.

## Pasos para publicar en Render

1. En Render: **New → Blueprint**, conectar el repo (cuenta de GitHub `RONALDCRUZ99`) y poner
   `despliegue/render.yaml` como «Blueprint path» (por defecto busca `render.yaml` en la raíz).
2. Render construye la imagen y genera `SECRETO_TOKEN`. La salud se revisa en `/api/salud`.
3. Probar: `https://<servicio>.onrender.com/` → ingresar con los usuarios de
   `CREDENCIALES-DEMO.md`.
4. (Opcional) Dominio propio, p. ej. `picklog.rcruzh.com`, apuntado al servicio.

## Probar la imagen en local

```
docker build -f despliegue/Dockerfile -t picklog .
docker run -p 8787:8787 -e SECRETO_TOKEN=un-secreto-de-al-menos-32-caracteres picklog
# http://localhost:8787
```

Sin Docker, el mismo modo de un solo servicio:
```
cd frontend && npm run build
cd ../backend && npm run build
NODE_ENV=production SECRETO_TOKEN=... DIR_WEB=../frontend/dist node dist/servidor.js
```
