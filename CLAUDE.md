# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Qué es
Demo 01 de la suite **Soluciones para agroindustrias** (portafolio rcruzh.com), pensada como
**producto vendible**, no solo como proyecto: marcaje de cosecha por jabas (escaneo de QR del
trabajador + SKU de jabas) que alimenta una **pre-planilla referencial** y se envía al ERP.
Solo labor de cosecha; la escalabilidad se cuenta, no se implementa.

Dos interfaces del mismo sistema, cada una con su **usuario demo** (ver `CREDENCIALES-DEMO.md`):
- **Administrador** — web responsive: tablero, configuración, integraciones (mapeador),
  trabajadores, conciliación, pre-planilla, envíos al ERP.
- **Campo / tareo** — APK Android: inicio de labor (fundo → lote → centro de costo →
  actividad → labor) y marcaje por escaneo; horas y parte diario.

Orden de trabajo acordado: **backend → frontend web → APK** (el APK se desarrolla al final).
El plan por fases y las decisiones están en `docs/PLAN.md` (marcar casillas al avanzar).

## Estructura del repo (mantenerla ordenada)
- `compartido/` — dominio en TypeScript puro (tipos, pagos, marcaje, conciliación,
  pre-planilla, dinero). Lo usan backend y frontend. Sin dependencias de runtime.
- `backend/` — Node + TypeScript + Hono. Integración (fuente de planilla, mapeo, envío al
  ERP), APIs externas **simuladas** (planilla, catálogos, ERP), usuarios demo, log.
- `frontend/` — Vue 3 + Vite + TypeScript (Pinia, Vue Router). Web admin + interfaz de campo;
  luego se empaqueta con Capacitor como APK.
- `docs/` — plan y documentos para compartir. Cualquier otra cosa que no sea frontend ni
  backend va en su propia carpeta de raíz, nunca suelta en la raíz.
- En la raíz solo: `README.md`, `CLAUDE.md`, `CREDENCIALES-DEMO.md`, `.github/`,
  `.gitignore`, `.gitattributes`, `.editorconfig`, `.vscode/`.

## Comandos
Cada carpeta (`compartido/`, `backend/`, `frontend/`) es un proyecto npm independiente; los
comandos se corren dentro de ella. Scripts comunes: `npm test`, `npm run test:watch`,
`npm run lint`, `npm run lint:ci` (sin --fix, lo que corre el CI), `npm run format`,
`npm run format:check`, `npm run type-check`.
```
npx vitest run src/__tests__/pago.spec.ts   # un solo archivo
npx vitest run -t "redondea"               # una prueba por nombre
```
- `frontend/`: `npm run dev`, `npm run build`.
- `backend/`: `npm run dev` (servidor con recarga), `npm run build`.
- **npm en esta máquina**: la red corta descargas (`ECONNRESET`). Si `npm install` falla o
  se cuelga, usar `npm install --prefer-offline --maxsockets=3 --fetch-retries=10
  --fetch-retry-mintimeout=5000 --fetch-retry-maxtimeout=60000 --fetch-timeout=180000`.
- El CI (`.github/workflows/ci.yml`) tiene un job por carpeta. Las pruebas van en
  `__tests__/` junto al código.

## Reglas de diseño (frontend) — obligatorias
- **Nada de diseño genérico "hecho por IA"**: prohibido el look por defecto (degradados
  violeta/azul, tarjetas idénticas con sombra, emojis como íconos, Inter/Roboto por defecto,
  todo centrado, textos de relleno). Cada pantalla debe verse diseñada a propósito.
- **Identidad agroindustrial**: paleta tomada del campo (verdes de follaje, tierra, arcilla,
  tonos de fruta como acento), tipografía con carácter y muy legible, iconografía coherente
  de una sola librería, datos presentados con claridad (tablas y cifras alineadas).
- **Campo (APK)**: pensado para sol directo, guantes y prisa: alto contraste, botones grandes,
  feedback visual y sonoro inmediato en cada lectura, una tarea por pantalla.
- **Admin (web)**: responsive de verdad (celular, tablet, escritorio), denso pero ordenado.
- Usar el plugin/skill `frontend-design` si está instalado.

## Lectura de códigos — compatible con cualquier dispositivo
Debe funcionar en celulares, PDAs y escáneres de distintas marcas. Todo pasa por una sola
interfaz `lectorCodigos` con fuentes intercambiables, configurables por dispositivo:
1. **Cámara** (celular): web con `BarcodeDetector`/ZXing; APK con ML Kit.
2. **Teclado / HID ("keyboard wedge")**: escáneres USB/Bluetooth y la mayoría de PDAs
   escriben el código + Enter. Funciona sin integración; se distingue de un humano por la
   velocidad de tecleo.
3. **Intent de Android** (APK en PDAs con escáner integrado: DataWedge y equivalentes de
   otras marcas): acción y clave del extra **configurables**, no codificadas por marca.
4. **Ingreso manual** como respaldo.
El motor de lecturas (`compartido/src/marcaje.ts`) no sabe de dónde viene la lectura.

## Integración (sin base de datos)
El backend es un intermediario: **API de planilla → filtrar → procesar → API del ERP**.
- Principio de producto: **nos adaptamos a las APIs existentes por configuración, no por
  código**. Nunca codificar nombres de campos de una API externa: todo pasa por un **perfil
  de mapeo** (campos, tipos, transformaciones, equivalencias de valores, catálogos, campos
  adicionales, autenticación, paginación).
- **Mapeador visual** (estilo vista de modelo de Power BI, con Vue Flow) en el admin: se
  carga la API, se infieren campos/tipos, se unen campos con líneas
  (`codigo → IdCodigoTrabajador`), se validan tipos y se guarda un perfil con huella del
  esquema que avisa si la API cambia. El motor de mapeo es código puro con pruebas.
- Envío al ERP: modelo canónico neutro → perfil → envío con id único (idempotencia),
  reintentos, cola y log.
- Sin motor de BD: el estado de trabajo vive en el dispositivo (cola offline del APK) y en
  archivos JSON del backend.
- En la demo las APIs externas están simuladas en el backend, pero se consumen por HTTP como
  si fueran reales. La UI muestra que son datos y campos de ejemplo.

## Dominio (`compartido/`)
- Montos siempre en **céntimos enteros** (`dinero.ts`); minutos enteros para horas.
- Pagos por día (la meta del mixto es diaria): destajo, jornal, mixto con regla de bono
  reemplazable. Pre-planilla **referencial**, sin reglas legales; la UI debe decirlo.
- Marcaje: QR del trabajador → SKU de jabas (cada SKU cuenta una vez; va pegado en ambos
  lados de la jaba) → siguiente trabajador. Rechazos con motivo para el log.
- Conciliación parte diario vs. jabas con tolerancia, comparando con enteros.

## Regla de oro: clean room
- **Nunca** abrir ni copiar nada de `PORTAFOLIO_RONALDOCRUZ\Datos_Varios\repos\` (contrato de
  confidencialidad): ni código, consultas, nombres de tablas/columnas, pantallas ni textos.
- Ningún conector, perfil o nombre puede reflejar esquemas o formatos de un ERP propietario
  conocido por experiencia laboral; solo estándares y documentación pública.
- Solo datos **sintéticos**. Nombres neutros: ni la empresa real, ni el ERP propietario, ni
  personas reales. Licencia MIT.

## Contexto de la suite y entorno
- Las demos 02–04 reutilizan los datos maestros de esta (fundo → lote, centros de costo,
  cosecheros): mantener ese modelo limpio. Reglas generales en `../INSTRUCCIONES.md`.
- Windows, 8 GB de RAM: un solo servidor de desarrollo a la vez.
- Repo privado `RONALDCRUZ99/cosecha-marcaje` (público al terminar).
- Responder al usuario, documentar, UI y commits: **en español**.
