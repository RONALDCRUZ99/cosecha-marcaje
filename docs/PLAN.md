# Plan de trabajo — PickLog (Demo 01: marcaje de cosecha por jabas y pre-planilla)

Plan por fases para cumplir el MVP y el "Terminado cuando" del `../README.md`.
Cada fase termina con algo que se puede ver o probar, y con commit propio.
Marcar las casillas a medida que se cumplen.

---

## Enfoque: vitrina de cosecha con dos interfaces

Es una demo **para mostrar**: solo labor de **cosecha**, con datos de ejemplo. No se construye
para otras labores, pero el diseño deja claro que escala (adaptadores reemplazables, tipo de
labor como punto de extensión, maestros compartidos con las demás demos). Eso se **cuenta** en
el README y en el tour; no se implementa.

Lo que debe verse son **dos interfaces del mismo sistema**:

| | Usuario de campo (encargado / marcador) | Administrador (oficina / planillas) |
|---|---|---|
| Dispositivo | **APK Android** (también web móvil) | **Web responsive** (escritorio, tablet y celular) |
| Diseño | Botones grandes, una tarea por pantalla, barra inferior | Panel con menú lateral, tablas, filtros, gráficos simples |
| Pantallas | **Inicio de labor** (fundo → lote → centro de costo → actividad → labor), **Marcaje de jabas** (QR / código), **Horas**, **Parte diario**, Mi resumen del día | **Tablero** del día, **Configuración**, **Trabajadores** (consulta RR.HH.), **Conciliación**, **Enviar a reporte → Pre-planilla**, Exportación |

- **Dos usuarios demo** (definido con Ronaldo, 2026-12-05): uno **administrador** (web) y
  uno **de campo / tareo** (APK). La pantalla de ingreso muestra las credenciales demo y un
  botón "Entrar con usuario demo" para cada uno. No es seguridad real: el backend simulado
  valida contra esos dos usuarios y el rol decide qué interfaz se abre.
- **Inicio de labor en el APK** (antes de escanear): elegir **fundo → lote**; el lote trae su
  **centro de costo** (el primero asociado, editable si el lote tiene varios); luego
  **actividad → labor**. Ese contexto queda fijo para todas las lecturas hasta que se cambie,
  y se guarda en cada jaba. Catálogos (fundos, lotes, centros de costo, actividades, labores)
  vienen de la API de planilla; en la demo solo la actividad de cosecha está habilitada.
- Ambas interfaces comparten el mismo estado: lo que se marca en campo aparece al instante en
  el tablero y la conciliación del administrador.
- El **APK** abre por defecto en la interfaz de campo (es la que se usa en el celular), pero
  también permite entrar con el usuario administrador.
- Tour guiado **por rol** (uno corto para cada interfaz).

---

## Integración: sin BD, el backend es un intermediario entre APIs

```
 API de planilla ──▶ [ filtrar lo que interesa ] ──▶ [ marcaje + horas + parte + conciliación ]
 (trabajadores)        activos, cosecha, fundo,          (estado de trabajo local del día)
                       campaña, tipo de planilla                        │
                                                                        ▼
                                              [ modelo canónico de cosecha (formato neutro) ]
                                                                        │
                                                          conector del ERP elegido
                                                                        ▼
                                                            API de envío al ERP
```

- **Entrada — `fuentePlanilla`**: consume la API de planilla de trabajadores. Cada empresa/país
  devuelve campos distintos, así que hay un **mapeo de campos configurable** (qué campo es el
  identificador — DNI, código de trabajador…, cuál es el estado, la labor, el fundo, el tipo de
  planilla) y **filtros** (solo activos, solo labor cosecha, fundo/campaña). La app se queda
  solo con lo que le interesa.
- **Proceso**: todo lo del flujo de campo y admin trabaja sobre un **modelo canónico** propio
  (independiente de cualquier ERP). El dispositivo guarda solo su trabajo pendiente (cola
  offline) y el backend su estado de trabajo en archivos JSON; no hay motor de base de datos.
- **Salida — `destinoERP`**: el paquete de cosecha (jabas por trabajador, horas, lote, centro de
  costo, campaña, montos referenciales) se transforma según un **perfil de mapeo** y se envía a
  la API del ERP. No hay un conector programado por ERP: el formato se arma en el
  **mapeador visual** (abajo). Se incluyen perfiles de ejemplo: genérico REST/JSON, plantilla
  de importación CSV/Excel y uno con estilo SAP basado en documentación pública.

### Mapeador visual de equivalencias (estilo "vista de modelo" de Power BI)

Sirve **para la entrada y para la salida**. Se configura **una vez** y queda guardado hasta
que la API cambie.

1. **Cargar la API**: se pega la URL y se hace una llamada de prueba (o se pega un JSON de
   ejemplo, o un esquema OpenAPI/JSON Schema si la API lo publica). La app **infiere los
   campos y sus tipos** (texto, entero, decimal, fecha, fecha-hora, booleano, listas).
2. **Lienzo**: a un lado las tablas de **nuestro modelo** (Trabajador, Jaba, Resumen de
   cosecha…), al otro la **entidad de la API**. Se arrastra una línea de campo a campo:
   `codigo ──▶ IdCodigoTrabajador`. Se pueden mover, acercar y ordenar las tablas.
3. **Sugerencias automáticas**: propone relaciones por parecido de nombre y de tipo
   (`codigo` ≈ `IdCodigoTrabajador`), que se aceptan o descartan.
4. **Validación de tipos** en cada línea — lo central para el envío:
   - 🟢 compatible (texto → string);
   - 🟡 convertible con una **transformación** configurable en la línea: formato de fecha
     (`AAAA-MM-DD`, `DD/MM/AAAA`…), céntimos → decimal con 2 decimales, número → texto con
     ceros a la izquierda, mayúsculas, valor por defecto, constante;
   - 🔴 incompatible: no deja guardar.
5. **Equivalencia de valores** (no solo de campos): p. ej. el estado `"A"` de la API =
   `activo` nuestro; los códigos de tipo de planilla de la API = nuestros tipos.
6. **Campos obligatorios** de la API que quedaron sin relación: se marcan en rojo.
7. **Vista previa**: un registro real transformado, mostrando **exactamente el JSON (o la
   fila) que se enviará**, antes de guardar.
8. **Guardar el perfil** con una huella del esquema de la API. Cada vez que se consulta la
   API se compara: si apareció, desapareció o cambió de tipo un campo, se avisa
   *"El mapeo necesita revisión"* y se resaltan los campos afectados.
9. Los perfiles se **exportan/importan** como JSON (un perfil = un "conector" reutilizable).

**Principio: nos adaptamos a las APIs que existen, por configuración, no por código.**
Para que eso sea real, además del mapeo de campos:
- **Catálogos también desde API**: centros de costo, fundos/lotes, labores, actividades,
  tipos de planilla, campañas… cada uno se carga de su API con su propio perfil de mapeo
  (o se edita a mano si no hay API). Nada de esto queda fijo en el código.
- **Campos adicionales**: si el ERP exige un dato que nuestro modelo no tiene (p. ej.
  *actividad* o *turno*), se define en Configuración como campo extra (tipo, obligatorio,
  origen: catálogo, constante o captura en campo) y aparece en el mapeador y, si aplica, en
  la pantalla de campo.
- **Conexión configurable**: autenticación (sin clave, API key, Bearer/token, usuario y
  clave), cabeceras, paginación y método de envío (uno por uno o en lote).
- La demo lo dice en pantalla: *"Datos y campos de ejemplo — en una implementación real se
  adaptan a las APIs de la empresa"*.

Límite honesto (para el README): lo configurable cubre campos, tipos, valores, catálogos,
filtros y conexión. Una **regla de negocio nueva** (otra fórmula de pago) o un **protocolo
distinto** (SOAP/XML, archivos por SFTP) sí requiere un adaptador nuevo en código, que se
enchufa en la misma interfaz sin tocar el resto.

Alcance inicial: campos anidados con ruta (`trabajador.documento.numero`) y un nivel de
listas (cabecera + detalle de jabas). Lienzo con **Vue Flow** (`@vue-flow/core`).

El **motor de mapeo** (aplicar perfil, convertir tipos, validar, comparar esquemas) es
TypeScript puro en `dominio/`, con pruebas; el lienzo es solo la forma visual de editarlo.
- **Envío robusto**: cada paquete con id único (idempotencia, para no duplicar si se reintenta),
  estados *pendiente / enviado / rechazado*, reintentos, cola local si no hay conexión, acuse
  o errores del ERP guardados en el **log**.
- **En la demo** ambas APIs están **simuladas** (latencia, errores ocasionales, respuestas de
  acuse), pero la app hace llamadas reales a través de la interfaz HTTP para que en
  Integraciones se pueda apuntar a una URL real sin tocar el código.
- Admin tiene una pantalla **Integraciones**: fuente de planilla (URL, mapeo, filtros,
  "probar conexión"), destino ERP (conector, URL, "probar envío") y bitácora de envíos.

> Clean room: los conectores se nombran de forma neutra o por estándares públicos. No se
> modelan esquemas, tablas ni formatos de ningún ERP propietario conocido por experiencia
> laboral (ver `../INSTRUCCIONES.md`).

---

## Decisiones previas (Preguntas abiertas del README)

Se adoptan estos valores por defecto (todos editables en Configuración).

| Pregunta | Propuesta por defecto | Alternativa configurable |
|---|---|---|
| Tipos de planilla de ejemplo | *Obreros de campo*, *Eventuales*, *Contratista* | Lista libre |
| Bono del pago **mixto** | Por **cada jaba sobre la meta** (`bono × max(0, jabas − meta)`) | Por tramos (dejar la interfaz lista, implementar después) |
| Meta de jabas | Por **trabajador y día** | Por cuadrilla (fuera del MVP) |

Otras decisiones técnicas propuestas:
- **Pinia** para el estado del frontend; lo pendiente de enviar se guarda en el dispositivo
  con **versión de esquema** (si cambia la versión, no se rompe).
- **Vitest** para pruebas; ESLint + Prettier; `vue-tsc` para tipos.
- Lectura en web: `BarcodeDetector` del navegador y, si no está, `@zxing/browser` (se carga
  solo al abrir la cámara); en el APK: ML Kit. Todo detrás de la interfaz `lectorCodigos`
  (ver «Lectura de códigos»).
- Exportación: CSV propio (sin librería), Excel con SheetJS (`xlsx`), PDF con `jspdf` +
  `jspdf-autotable`. Cargar Excel/PDF con `import()` dinámico para no pesar en el arranque.
- Montos en soles redondeados a 2 decimales **solo al mostrar/exportar**; los cálculos
  internos trabajan en céntimos (enteros) para evitar errores de coma flotante.

---

## Arquitectura

Orden de trabajo acordado (2026-12-05): **backend → frontend web → APK**.

```
compartido/src/          ← dominio en TS puro: tipos, dinero, pagos, marcaje, conciliación,
                           pre-planilla, paquete. Sin dependencias. Lo usan backend y frontend
                           (alias `@compartido/*`).
  mapeo/                 ← motor de mapeo: inferir esquema, JSON Schema, aplicar perfil,
                           convertir tipos, validar (semáforo), sugerir, huella del esquema

backend/src/             ← Node + TypeScript + Hono
  app.ts                 ← rutas y middlewares
  auth/                  ← los dos usuarios demo, login, token y rol
  rutas/                 ← integración (perfiles, exploración, simulación) y operación
                           (campo, tablero, configuración, reportes, envíos)
  integracion/           ← clienteHttp (auth, paginación, reintentos), perfiles,
                           fuentePlanilla (API de planilla → filtrar → mapear → guardar) y
                           destinoErp (paquete canónico → perfil → envío idempotente)
  registro/              ← recepción de jabas/horas/partes desde los dispositivos, anulaciones
  reportes/              ← conciliación, pre-planilla, reportes y tablero (usa compartido/)
  log/                   ← bitácora de eventos y envíos
  almacen/               ← persistencia en archivos JSON (sin motor de BD)
  externos/              ← APIs EXTERNAS SIMULADAS, como si fueran de otra empresa:
    planilla.ts          ←   trabajadores y catálogos con nombres de campo "ajenos",
                             API key, paginación, latencia, errores y «versión 2» de demo
    erp.ts               ←   recepción de paquetes: acuse, rechazo por validación, caída
  datos/                 ← generador de datos sintéticos con semilla fija, repositorio y
                           validación de la configuración

frontend/src/
  lector/                ← `lectorCodigos`: teclado/HID, cámara (BarcodeDetector/ZXing),
                           evento de intent para el APK; aviso sonoro y por vibración
  campo/                 ← jornada del dispositivo y cola offline (lógica pura, con pruebas)
  api/                   ← cliente HTTP del backend
  stores/                ← Pinia: sesión y jornada (se guarda en el equipo y sincroniza)
  vistas/admin/          ← web responsive (+ integracion/: mapeador con Vue Flow)
  vistas/campo/          ← interfaz de tareo (luego APK)
  componentes/  estilos/ ← sistema de diseño (ver DESIGN.md)
  utilidades/ composables/ ← formatos, exportación, nombres; carga y rangos de fechas

docs/                    ← plan y documentos para compartir
```

- El frontend **solo habla con nuestro backend**. Las claves de las APIs externas y los
  perfiles de mapeo viven en el backend, nunca en el APK.
- Rutas por rol (`/admin/...`, `/campo/...`); el backend valida el token y el rol.
- Despliegue: un solo servicio Node que también sirve la web (`DIR_WEB`). Opciones y pasos en
  `docs/despliegue.md`; recomendado empezar con Render gratuito.

### Lectura de códigos: celulares, PDAs y escáneres de cualquier marca
Una sola interfaz `lectorCodigos` con fuentes intercambiables, elegidas en cada equipo en
«Lector de este equipo» (campo → Resumen). El motor de marcaje (`compartido/src/marcaje.ts`) no sabe de dónde viene la
lectura.

| Fuente | Dispositivos | Cómo |
|---|---|---|
| **Cámara** | Celulares | Web: `BarcodeDetector` o ZXing. APK: ML Kit (rápido, funciona sin conexión). |
| **Teclado / HID** ("keyboard wedge") | Escáneres USB/Bluetooth y la mayoría de PDAs | El equipo "escribe" el código + Enter. Sin integración; se distingue de un humano por la velocidad de tecleo. |
| **Intent de Android** | PDAs con escáner integrado (DataWedge y equivalentes de otras marcas) | El APK escucha un broadcast; la **acción y la clave del extra son configurables**, sin código por marca. |
| **Manual** | Cualquiera | Respaldo si la etiqueta está dañada. |

Pruebas previstas: celular con cámara, una PDA con escáner integrado y un escáner Bluetooth.
En la demo web habrá un "simulador de escáner" para probar sin hardware.

### Modelo de datos (resumen)
- **Maestros**: `Empresa → Fundo → Lote` (cada lote con `centroCostoId`), `CentroCosto`,
  `Campaña` (cultivo, fechas), `TipoPlanilla`, `TipoPago` (`destajo | jornal | mixto`).
- **Parámetros**: tarifa por jaba, tarifa por hora, meta de jabas, bono por jaba sobre meta,
  peso promedio por jaba (kg), tolerancia de conciliación (%).
- **Trabajador** (viene del adaptador): `codigo` (fotocheck), nombre, estado
  (`activo | cesado | vacaciones`), tipo de planilla, tipo de pago.
- **Marcaje**: una fila por jaba — `{ id, sku, trabajadorId, loteId, fecha, hora,
  dispositivo, origen: 'qr'|'manual', anulada?, motivoAnulacion? }` (ver "Flujo de marcaje").
- **Log de eventos**: `{ fechaHora, tipo, usuario, dispositivo, detalle }` — lecturas
  aceptadas y rechazadas, anulaciones, envíos a reporte.
- **Horas**: `{ fecha, trabajadorCodigo, ingreso?, salida?, totalHoras }`.
- **Parte diario**: `{ fecha, loteId, centroCostoId, personas, jabasEstimadas, encargado }`.
- **Reporte enviado**: foto (snapshot) de la pre-planilla con fecha/rango y parámetros usados,
  para que cambiar la configuración después no altere un reporte ya enviado.

### Fórmulas (núcleo de las pruebas)
- Destajo: `jabas × tarifaJaba`
- Jornal: `horas × tarifaHora`
- Mixto: `horas × tarifaHora + max(0, jabas − meta) × bonoJaba`
- Kg estimados: `jabas × pesoPromedio`
- Conciliación por fecha + lote: `dif% = (jabasMarcadas − jabasEstimadas) / jabasEstimadas`;
  **OK** si `|dif%| ≤ tolerancia`, si no **Revisar**. Casos borde: estimado = 0, lote sin
  parte diario, parte sin marcajes.


---

## Fases

### Fase 0 — Andamiaje y CI ✅ (2026-12-05)
- [x] Proyecto Vite + Vue 3 + TS, Pinia, Vue Router, Vitest, oxlint + ESLint, Prettier.
- [x] CI en GitHub Actions; repo privado `RONALDCRUZ99/cosecha-marcaje`.
- [x] Estructura ordenada por carpetas de raíz; `CLAUDE.md` con comandos.

### Fase 1 — Dominio y cálculos ✅ (2026-12-05, 49 pruebas)
- [x] Tipos del modelo (usuario/rol, contexto de labor, jaba por SKU, log).
- [x] Motor de lecturas del marcaje (trabajador → SKU, repetido, de otro trabajador, no
      activo, vencimiento opcional por tiempo).
- [x] Pagos destajo/jornal/mixto por día; horas con cruce de medianoche.
- [x] Conciliación con tolerancia y casos borde; pre-planilla con resúmenes.

### Fase 2 — Backend: base
- [x] Mover el dominio a `compartido/` (con sus pruebas) y usarlo desde frontend y backend.
- [x] `backend/`: Node + TS + Hono, Vitest, lint, formato; job propio en el CI.
- [x] Usuarios demo (`admin.demo`, `campo.demo`), login, token y control por rol.
- [x] Generador de datos sintéticos con semilla fija (1 empresa, 2 fundos, 6 lotes, centros
      de costo, actividades y labores —solo cosecha habilitada—, 40 trabajadores con algunos
      cesados/de vacaciones, 1 semana de jabas y horas).
- [x] Almacén en archivos JSON + "restaurar datos de ejemplo".
- [x] Bitácora de eventos.

**Listo cuando**: se hace login con ambos usuarios por HTTP y el rol limita las rutas. ✅ (2026-12-05, 39 pruebas)

### Fase 3 — Backend: APIs externas simuladas
- [x] `externos/planilla`: trabajadores y catálogos con nombres de campo distintos a los
      nuestros (p. ej. `IdCodigoTrabajador`, `NroDocumento`, `EstadoLaboral`), API key,
      paginación, latencia 300–800 ms, errores ocasionales; incluye otras labores para
      demostrar el filtrado.
- [x] `externos/erp`: recibe paquetes; responde acuse, rechazo por validación o caída
      temporal; detecta duplicados por id.

**Listo cuando**: ambas APIs responden por HTTP y sus comportamientos tienen pruebas. ✅ (2026-12-05, 22 pruebas nuevas)

### Fase 4 — Backend: motor de mapeo e ingesta de planilla
- [x] Motor de mapeo (puro, con pruebas, en `compartido/src/mapeo/`): inferir esquema de un JSON, aplicar perfil,
      convertir tipos (fechas, decimales, céntimos, texto con ceros…), equivalencias de
      valores, obligatorios, huella del esquema y detección de cambios.
- [x] Perfiles guardados (entrada y salida). Exportar = GET del perfil en JSON; importar = PUT de
      relaciones y esquema. (Salida al ERP: en la Fase 5.)
- [x] `fuentePlanilla`: consumir la API externa (auth, paginación) → filtrar (activos,
      cosecha, fundo/campaña) → mapear → servir catálogos y trabajadores a la app.
- [x] Endpoints para el mapeador: cargar API de muestra, sugerir relaciones, vista previa.

**Listo cuando**: con un perfil de ejemplo, la app recibe trabajadores y catálogos ya
homologados desde la API simulada, y un cambio de campo en la API se detecta. ✅ (2026-12-05;
31 pruebas del motor en `compartido/`, 20 de integración en `backend/`)

### Fase 5 — Backend: registro, reportes y envío al ERP
- [x] Recepción por lotes de jabas, horas y partes desde los dispositivos (idempotente, para
      que la cola offline del APK pueda reintentar sin duplicar); anulaciones con motivo.
- [x] Conciliación y pre-planilla (usando `compartido/`); snapshot de reporte enviado.
- [x] Envío al ERP: paquete canónico → perfil → envío con id único, reintentos, estados
      *pendiente / enviado / rechazado*, bitácora de envíos.
- [x] Contrato de la API documentado (OpenAPI, en `/api/openapi.json`).

**Listo cuando**: un día completo de datos sintéticos se concilia, se arma la pre-planilla y
llega a la API ERP simulada en el formato del perfil, reintentando ante caídas sin duplicar.
✅ (2026-12-05; 27 pruebas nuevas, 108 en el backend; probado de punta a punta con el servidor real)

### Fase 6 — Frontend: sistema de diseño, ingreso y layouts
- [x] Skill de diseño elegido e instalado en el proyecto: **Impeccable** (con hook). Taste Skill
      queda para la página de producto (está orientado a sitios/landings).
- [x] `/impeccable init` → `PRODUCT.md` (contexto del producto) y definir con Ronaldo la dirección visual
      antes de escribir pantallas.
- [x] Dirección visual elegida por el autor en la ronda de Impeccable: «App de consumo cálida»
      (contrato en `.impeccable/surfaces/`).
- [x] Sistema de diseño (ver reglas en `CLAUDE.md`): paleta, tipografía,
      íconos, componentes base. Nada de diseño genérico.
- [x] Pantalla de ingreso con las credenciales demo visibles; el rol abre su interfaz.
- [x] Layout admin responsive (menú lateral en escritorio, navegación compacta en celular).
- [x] Layout campo: una tarea por pantalla, alto contraste, botones grandes.
- [x] Marcaje en una sola ventana (pedido del autor): un único «Escanear» para fotocheck y
      jabas, con el motor real de lecturas y la planilla real; simulación del lector para la demo.
- [x] Revisión final de Impeccable (dos rondas de arreglos, veredicto «ship») y `DESIGN.md`.

### Fase 7 — Frontend admin
- [x] Tablero del día: cifras (jabas, kg, trabajadores, monto referencial), jabas por hora y
      por día (skill dataviz, color de datos validado), lotes con su conciliación, alertas.
- [x] Conciliación por rango, con filtro «solo lo que no cuadra».
- [x] Pre-planilla: por trabajador y resúmenes por fundo/lote/centro de costo; exportación
      CSV, Excel y PDF (cargados bajo demanda); «Enviar a reporte».
- [x] Envíos al ERP: reportes (enviar, reintentar, anular) e historial con acuse y errores.
- [x] Trabajadores (búsqueda y filtros), Configuración (validada en el servidor, errores por
      campo) y Bitácora.
- [x] Backend: `GET /api/admin/tablero` y `GET/PUT /api/admin/configuracion`.
- [x] Revisión final de Impeccable (recaptura a página completa en celular y una ronda de
      arreglos: confirmación al anular, listas compactas, barra inferior, rótulos; veredicto «ship»).

### Fase 8 — Frontend admin: Integraciones (mapeador visual)
- [x] Lienzo estilo Power BI con Vue Flow: relaciones arrastrables, sugerencias, semáforo de
      tipos, transformaciones, equivalencias de valores, obligatorios, vista previa, guardar
      perfil, aviso de cambio de esquema. Más: vista en lista (accesible y la de celular),
      perfil de salida al ERP con vista previa del último reporte, enlaces directos
      `?perfil=…&campo=…` y demo «la API publica la versión 2» para mostrar el cambio de esquema.
- [x] Revisión final de Impeccable (dos rondas: etiquetas de líneas, foco del editor, semáforo
      no solo por tono, selectores y textos; veredicto «ship»).

### Fase 9 — Frontend campo (web)
- [x] Inicio de labor: fundo → lote → centro de costo → actividad → labor (una pregunta por
      pantalla; los pasos con una sola opción se eligen solos).
- [x] Marcaje con `lectorCodigos` (cámara web con BarcodeDetector/ZXing, teclado/HID por
      velocidad de tecleo, evento de intent para el APK, manual, simulador de escáner),
      feedback visual, sonoro y por vibración, contador del trabajador en curso, deshacer.
- [x] Horas, parte diario, mi resumen del día; cola offline con reintento (lotes idempotentes:
      un lote sin respuesta se reenvía idéntico; el cambio de día conserva lo no enviado).
- [x] Fotochecks y etiquetas de jaba de ejemplo para imprimir y probar (`/imprimir`).
- [x] Revisión final de Impeccable (una ronda: fotochecks CR80 exactos, deshacer que nombra la
      jaba, franja de pasos AAA, «Sin horas» como estado, sin botón de cámara en PDA; «ship»).

### Fase 10 — Publicación web y tour
- [x] Despliegue preparado sin publicar (decisión 2026-12-15): un solo servicio (el backend sirve
      la web), imagen Docker probada en CI, blueprint de Render. Opciones investigadas en
      `docs/despliegue.md`.
- [x] Publicado en Render gratuito: https://picklog.onrender.com (blueprint
      `despliegue/render.yaml`, se despliega solo con cada push a `main`).
- [x] Tour corto por rol: tarjeta no bloqueante que abre cada pantalla y señala la pieza; se
      ofrece la primera vez y queda en «Ver recorrido» (`?tour=0` lo evita en capturas).

### Fase 11 — APK Android
- [x] Capacitor 8 (`frontend/android`); abre en la interfaz de campo con el usuario
      `campo.demo` y habla con el backend publicado (`frontend/.env.apk`).
- [x] Lector: intents de PDA configurables (plugin nativo propio `LectorIntent`) +
      teclado/HID + cámara. *Decisión*: la cámara usa el mismo lector web (BarcodeDetector,
      que en Android lo resuelve el sistema, o ZXing) dentro del APK, sin plugin de ML Kit:
      una sola implementación y lectura continua sin pantalla nativa aparte. ML Kit queda como
      mejora si en campo hiciera falta más velocidad.
- [x] Trabajo sin conexión con cola y sincronización (la misma de la web: la jornada se
      guarda en el equipo).
- [x] Build en GitHub Actions (`.github/workflows/apk.yml`) y publicación como Release
      (tag `v*`): primera, `v0.1.0`. Firmado con la clave de depuración (demo).
- [ ] Probar en equipos reales: celular (cámara), PDA (intent) y escáner Bluetooth (teclado).

**Listo cuando**: el APK se instala y marca en un celular, una PDA y con un escáner Bluetooth.

### Fase 12 — Cierre
- [x] README final (problema, decisiones, diagrama, cómo correrlo), licencia MIT, revisión
      clean room (archivos e historial de git: sin nombres de sistemas reales ni secretos).
- [x] Capturas en `docs/capturas/` (usadas en el README).
- [ ] Video del flujo: marcar en el APK → verlo en el admin → conciliar → pre-planilla →
      envío al ERP (grabarlo en un celular real).
- [x] Sección «Cómo escala» (en el README).
- [x] Repo público (2026-12-15): https://github.com/RONALDCRUZ99/cosecha-marcaje, con la demo
      como sitio del repo y la Release del APK descargable.
- [ ] Enlaces en el caso `cosecha-registro-campo` del CMS del portafolio.
- [ ] Material para la página de producto (ver `docs/propuesta-pagina-producto.md`).

---

## Flujo de marcaje por escaneo (definido con Ronaldo, 2026-12-05)

```
[QR trabajador] → [SKU jaba] → [SKU jaba] → … → [QR siguiente trabajador] → [SKU] → …
```
1. Se escanea el **QR del trabajador**. El identificador depende de la data de planilla
   (y del país): **DNI**, **código de trabajador** u otro. En Configuración se elige qué campo
   es el identificador (`tipoIdentificador`), y el adaptador busca por ese campo.
2. Luego se escanean los **SKU únicos de las jabas**. Cada jaba lleva su etiqueta pegada
   **en ambos lados** con el mismo SKU (para leerla desde cualquier lado), así que un SKU
   cuenta **una sola vez**: leerlo de nuevo no suma otra jaba.
3. Escanear un **nuevo QR de trabajador** cierra el grupo anterior y abre el siguiente.
   Así sucesivamente.
4. El escáner distingue el tipo de lectura por su formato (prefijo o patrón configurable
   para SKU vs. identificador de trabajador).

Consecuencia en el modelo: el marcaje pasa a ser **una fila por jaba**
(`{ sku, trabajadorId, loteId, fecha, hora, dispositivo }`) en lugar de una cantidad
agregada; las jabas por trabajador se obtienen contando.

**Detalles por definir (se ven sobre la marcha):**
- [ ] Intervalo máximo entre el QR del trabajador y sus jabas. *Implementado como parámetro
      `minutosMaxGrupo` (por defecto sin límite); falta elegir el valor.* Un SKU sin
      trabajador escaneado se rechaza.
- [ ] SKU ya registrado para **otro** trabajador o en otro día: ¿error, aviso o reasignar?
      *Por ahora se rechaza y queda en el log; reasignar sería una anulación desde admin.*
- [ ] Cuándo y quién puede **eliminar jabas**. *Por defecto: siempre con motivo; campo anula
      solo las suyas, admin cualquiera; nadie anula jabas de un día ya enviado al ERP.*
- [x] **Logs / auditoría**: bitácora con ingresos, sincronizaciones, lotes de campo, lecturas
      que envía el dispositivo (incluidas las rechazadas), anulaciones con motivo, reportes y
      envíos al ERP. Las jabas anuladas no se borran: se marcan.
