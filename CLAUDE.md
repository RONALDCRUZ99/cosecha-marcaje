# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Estructura del repo (mantenerla ordenada)
- `frontend/` — app Vue 3 + Vite + TypeScript (Pinia, Vue Router, Vitest, oxlint + ESLint,
  Prettier). Todo lo de interfaz y la lógica de dominio que corre en el navegador.
- `backend/` — APIs simuladas (planilla y ERP) que consume el frontend. Sin base de datos.
- `docs/` — plan y documentación. Cualquier otra cosa que no sea frontend ni backend va en
  su propia carpeta de raíz, nunca suelta en la raíz.
- En la raíz solo: `README.md`, `CLAUDE.md`, `.github/`, `.gitignore`, `.gitattributes`,
  `.editorconfig`, `.vscode/`.

El plan por fases está en `docs/PLAN.md` (marcar sus casillas al avanzar).

## Comandos (desde `frontend/`)
```
npm install            # la red de esta máquina corta descargas: si falla con ECONNRESET,
                       # reintentar con --prefer-offline --maxsockets=3 --fetch-retries=10
npm run dev            # servidor de desarrollo
npm test               # pruebas (vitest run)
npx vitest run src/dominio/__tests__/dinero.spec.ts   # un solo archivo
npx vitest run -t "redondea"                          # una prueba por nombre
npm run test:watch
npm run lint           # oxlint + eslint con --fix
npm run lint:ci        # sin --fix (lo que corre el CI)
npm run format         # prettier --write src/
npm run type-check     # vue-tsc
npm run build          # type-check + build
```
El CI (`.github/workflows/ci.yml`) corre en `frontend/`: lint:ci, format:check, type-check,
test y build-only. Las pruebas van en carpetas `__tests__/` junto al código.
Montos: siempre en céntimos enteros (`frontend/src/dominio/dinero.ts`).

Antes de empezar, leer `README.md` (alcance, flujo, MVP con casillas a marcar) y
`../INSTRUCCIONES.md` (reglas de toda la suite). Resolver con Ronaldo las "Preguntas abiertas"
del README antes de fijar valores por defecto.

## Regla de oro: clean room
- **Nunca** abrir ni copiar nada de `PORTAFOLIO_RONALDOCRUZ\Datos_Varios\repos\` (contrato de
  confidencialidad): ni código, consultas, nombres de tablas/columnas, pantallas ni textos.
  Tampoco el esquema del ERP del proveedor.
- Solo datos **sintéticos** generados por este repo. Nombres neutros: ni la empresa real, ni el
  ERP propietario, ni personas reales. Licencia MIT.

## Qué es
Demo 01 de la suite **Soluciones para agroindustrias** (portafolio rcruzh.com): marcaje de
cosecha por jabas que alimenta una **pre-planilla referencial**. Corre 100 % en el navegador,
**sin base de datos** (estado en localStorage). Solo labor de cosecha.

Stack previsto: Vue 3 + Vite + TypeScript · localStorage · exportación CSV/Excel/PDF · PWA ·
Vercel (estático) · Capacitor → APK Android compilado en **GitHub Actions** (no hay Android
Studio local).

## Enfoque de vitrina
Solo cosecha. Lo que importa mostrar son **dos interfaces del mismo sistema**, sin login real
(se elige el rol al entrar y se cambia desde la cabecera):
- **Usuario de campo** (celular, web y APK): marcaje, horas, parte diario.
- **Administrador** (escritorio): tablero, configuración, trabajadores, conciliación,
  pre-planilla. Detalle en `docs/PLAN.md`.

La escalabilidad (otras labores, otros ERPs) se cuenta en el README; no se implementa.

## Integración (sin base de datos)
La app es un intermediario: **API de planilla → filtrar → procesar → API de envío al ERP**.
- `src/integracion/fuentePlanilla/`: cliente HTTP + mapeo de campos configurable (el
  identificador puede ser DNI, código de trabajador, etc.) + filtros (activos, cosecha…).
- `src/integracion/destinoERP/`: modelo canónico neutro → **perfil de mapeo** → envío con
  id único, reintentos, cola sin conexión y log.
- **Mapeador visual** (estilo vista de modelo de Power BI, con Vue Flow) para entrada y
  salida: se carga la API, se infieren campos/tipos, se unen campos con líneas
  (`codigo → IdCodigoTrabajador`), se validan tipos y transformaciones, y se guarda un perfil
  con huella del esquema que avisa si la API cambia. El motor de mapeo es TS puro en
  `dominio/` y lleva pruebas; el lienzo solo lo edita.
- En la demo ambas APIs están simuladas, pero se llaman por la misma interfaz HTTP.
- Principio de diseño: **nos adaptamos a las APIs existentes por configuración, no por
  código**. Catálogos (centros de costo, labores, actividades, lotes…), campos adicionales,
  autenticación y paginación son configurables. No codificar nombres de campos de una API
  externa: todo pasa por un perfil de mapeo.
- `localStorage` guarda solo el trabajo del dispositivo (jornada, cola de envíos), no es BD.
- Clean room: ningún conector ni nombre puede reflejar esquemas o formatos de un ERP
  propietario conocido por experiencia laboral; solo estándares/documentación pública.

## Arquitectura prevista (decisiones del README)
- **Flujo**: Configurar → Trabajadores activos → Marcaje de jabas → Horas → Parte diario +
  conciliación → *Enviar a reporte* → Pre-planilla (+ resúmenes por fundo/lote/centro de costo).
- **Todo es configurable** desde una pantalla de configuración, con botón "Restaurar datos de
  ejemplo": empresa → fundo → lote, centros de costo, campaña/cultivo, tipos de planilla,
  tipos de pago, tarifas, meta de jabas, peso promedio por jaba, tolerancia de conciliación.
- La consulta de trabajadores (`fuentePlanilla`, ver "Integración") se simula con latencia y
  estados activo/cesado/vacaciones. Solo los trabajadores activos se pueden marcar.
- **Cálculos de pago** (deben tener pruebas): *destajo* (S/ por jaba), *jornal* (S/ por hora),
  *mixto* (jornal + bono por jaba sobre la meta). **Conciliación** parte diario vs. marcaje:
  OK / Revisar según tolerancia (p. ej. ±5 %).
- La pre-planilla es **referencial**: no aplica reglas legales (beneficios, descuentos,
  regímenes) y la UI debe decirlo.
- Marcaje pensado para celular (botones grandes), con escaneo QR del fotocheck (cámara) o
  código escrito, y "deshacer el último registro".

## Contexto de la suite
Las demos 02 (recepción QR), 03 (mapa de lotes) y 04 (tablero agro) reutilizan los datos
maestros de esta (empresa → fundo → lote, centros de costo, cosecheros): mantener ese modelo
limpio y exportable. Se trabaja una demo a la vez hasta cumplir su "Terminado cuando".

## Entorno
- Windows, 8 GB de RAM: un solo servidor de desarrollo a la vez.
- Crear el repo de GitHub privado cuando haya algo que mostrar
  (`gh repo create <nombre> --private --source . --remote origin --push`); público al terminar.
- Documentación, UI y commits en español.
