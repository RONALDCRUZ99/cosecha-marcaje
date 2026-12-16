# PickLog — registro de cosecha por jabas, de la cuadrilla al ERP

![PickLog](Logos/picklog-logotipo.svg)

[![CI](https://github.com/RONALDCRUZ99/cosecha-marcaje/actions/workflows/ci.yml/badge.svg)](https://github.com/RONALDCRUZ99/cosecha-marcaje/actions/workflows/ci.yml)

> Demo 01 de la suite **Soluciones para agroindustrias** del portafolio
> [rcruzh.com](https://rcruzh.com). Hecha desde cero con **datos sintéticos** (clean room).

| | |
|---|---|
| **Demo web** | **https://picklog.onrender.com** (plan gratuito: si estaba dormida, el primer acceso tarda ~1 min) |
| **APK de campo** | [Releases](https://github.com/RONALDCRUZ99/cosecha-marcaje/releases) (Android; firmado con clave de depuración, es una demo) |
| **Usuarios demo** | `admin.demo` / `demo2026` (panel) · `campo.demo` / `demo2026` (campo) — ver [`CREDENCIALES-DEMO.md`](CREDENCIALES-DEMO.md) |

## El problema

En la cosecha a destajo, cada jaba es dinero para el trabajador y costo para la empresa. Hoy
es común que el conteo se anote en papel o en hojas sueltas, que la oficina lo digite otra vez
para la planilla y que el parte del encargado no cuadre con lo que realmente salió del campo.
Además, cada empresa tiene su propio sistema de planilla y su propio ERP, con nombres de campo y
formatos distintos: las soluciones de tareo suelen pedir que la empresa se adapte a ellas.

## Lo que hace PickLog

- **Campo (APK o web móvil):** el encargado elige dónde trabaja la cuadrilla (fundo → lote →
  centro de costo → actividad → labor) y, en una sola pantalla, escanea el **fotocheck** del
  trabajador y luego las **etiquetas de sus jabas**. Cada jaba lleva su SKU en ambos lados y
  cuenta una sola vez. Funciona **sin señal**: todo se guarda en el equipo y se envía solo.
  Lee con la **cámara**, con **PDAs** (por intent configurable) y con **escáneres USB o
  Bluetooth** de cualquier marca.
- **Administración (web responsive):** tablero del día, **conciliación** del parte del
  encargado contra lo escaneado, **pre-planilla referencial** (destajo, jornal y mixto),
  envío al ERP, trabajadores, configuración y bitácora.
- **Integración por configuración, no por código:** un **mapeador visual** (estilo vista de
  modelo de Power BI) une los campos de la API de planilla y del ERP con los de PickLog, valida
  los tipos y avisa cuando la API cambia. Se configura una vez, sin programar.

| Tablero del día | Mapeador: la API cambió y se corrige sin código |
|---|---|
| ![Tablero](docs/capturas/admin-tablero.png) | ![Mapeador](docs/capturas/admin-mapeador.png) |

| Inicio de labor | Marcaje en una sola ventana |
|---|---|
| <img src="docs/capturas/campo-inicio.png" alt="Inicio de labor" width="300"> | <img src="docs/capturas/campo-marcaje.png" alt="Marcaje" width="300"> |

> La pre-planilla es un **cálculo referencial**: no aplica reglas legales de planilla
> (beneficios, descuentos, regímenes). La pantalla lo dice.

## Cómo funciona

```mermaid
flowchart LR
  subgraph Empresa["Sistemas de la empresa (simulados en la demo)"]
    P["API de planilla<br/>campos y códigos propios"]
    E["API del ERP<br/>contrato JSON Schema"]
  end
  subgraph PickLog
    B["Backend Node + Hono<br/>sin base de datos"]
    M["Motor de mapeo<br/>perfiles con huella del esquema"]
  end
  C["Campo: APK / web móvil<br/>cola sin conexión"]
  A["Administración: web"]

  P -- "homologar y filtrar<br/>a cosecha" --> M --> B
  C -- "lotes idempotentes" --> B
  A <--> B
  B -- "reporte → perfil de salida<br/>clave de idempotencia" --> E
```

- El backend es un **intermediario**: consume la API de planilla, filtra al personal de
  cosecha, homologa con un perfil de mapeo, recibe lo del campo y envía cada reporte al ERP en
  el formato que este publica. En la demo, las dos APIs externas viven en el mismo servidor
  pero se consumen **por HTTP**, con su propia autenticación, latencia y caídas simuladas.
- **Sin motor de base de datos:** el estado de trabajo son archivos JSON en el servidor y la
  jornada del encargado vive en su equipo.
- **Nada se duplica:** un lote del campo que no recibió respuesta se reenvía idéntico; el
  envío al ERP lleva una clave única y un reintento se reconoce como tal.

## Decisiones principales

- **Configuración antes que código:** ningún nombre de campo externo está escrito en el
  código; todo pasa por perfiles de mapeo con validación de tipos, conversiones y
  equivalencias de valores (p. ej. `A → activo`).
- **Una sola interfaz de lectura (`lectorCodigos`)** con fuentes intercambiables: el motor
  del marcaje no sabe si la lectura vino de la cámara, de una PDA o de un escáner.
- **Montos en céntimos enteros** y horas en minutos enteros: sin errores de coma flotante.
- **Diseño para el campo:** contraste alto, botones de 48–56 px, una tarea por pantalla, sin
  ventanas que interrumpan el escaneo, sonido y vibración por tipo de lectura. Sistema de
  diseño en [`DESIGN.md`](DESIGN.md).

El plan por fases y todas las decisiones están en [`docs/PLAN.md`](docs/PLAN.md).

## Cómo escala

La demo registra **solo cosecha** y una empresa; lo siguiente se cuenta, no está implementado:

- **Otras labores** (poda, raleo, riego): el modelo ya separa actividad y labor; cambia la
  unidad de medida (jaba, planta, hora) y la forma de pago.
- **Una base de datos real:** el almacén está detrás de una interfaz (`Almacen`); cambiar
  archivos JSON por PostgreSQL es un adaptador nuevo, sin tocar las reglas.
- **Otro sistema de planilla u otro ERP:** se agrega un perfil de mapeo y una conexión
  (autenticación, paginación, URL), no código. Un ERP con otro contrato solo pide otro perfil
  de salida.
- **Varias empresas y muchos equipos:** los lotes del campo ya son idempotentes y traen el
  id del equipo; separar por empresa es un dato más en el contexto de labor.
- **Más velocidad de lectura con cámara:** el APK puede sumar ML Kit sin cambiar el motor,
  como una fuente más de `lectorCodigos`.

## Correrlo en local

Requisitos: Node 24. Cada carpeta es un proyecto npm independiente.

```bash
# 1. Backend (http://localhost:8787; genera datos de ejemplo la primera vez)
cd backend && npm install && npm run dev

# 2. Web (http://localhost:5173; usa el backend por proxy)
cd frontend && npm install && npm run dev
```

O todo en un solo servicio, como en producción:

```bash
docker build -f despliegue/Dockerfile -t picklog .
docker run -p 8787:8787 -e SECRETO_TOKEN=un-secreto-de-al-menos-32-caracteres picklog
```

Pruebas en cada carpeta: `npm test`, `npm run lint:ci`, `npm run type-check`. El CI corre todo
eso, construye la imagen de despliegue y la prueba. El APK se compila en GitHub Actions
(`.github/workflows/apk.yml`) y se publica en Releases con cada tag `v*`.
Despliegue y opciones de hosting: [`docs/despliegue.md`](docs/despliegue.md).

## Estructura

```
compartido/   dominio en TypeScript puro: pagos, marcaje, conciliación, pre-planilla, mapeo
backend/      Node + Hono: integración, APIs externas simuladas, registro, reportes, ERP
frontend/     Vue 3 + Vite: panel de administración, interfaz de campo y APK (Capacitor)
despliegue/   imagen Docker y blueprint de Render
docs/         plan, despliegue y capturas
Logos/        marca PickLog
```

## Datos y clean room

Todo es **sintético**: personas, documentos, fundos, lotes, montos y las APIs de planilla y
ERP. Ningún nombre, esquema ni formato proviene de un sistema real o de una empresa
existente; solo se usan estándares públicos (JSON Schema, HTTP, Idempotency-Key).

## Licencia

[MIT](LICENSE) © 2026 Ronaldo Cruz
