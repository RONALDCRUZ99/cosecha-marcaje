# Plan de trabajo — Demo 01 Cosecha (marcaje por jabas y pre-planilla)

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

## Integración: la app no tiene BD, es un intermediario entre APIs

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
  (independiente de cualquier ERP). `localStorage` es solo almacenamiento de trabajo del
  dispositivo (jornada en curso, cola de envíos pendientes), no una base de datos del sistema.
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
- **Pinia** para el estado + persistencia en `localStorage` con **versión de esquema**
  (si cambia la versión, se restauran los datos de ejemplo en lugar de romper).
- **Vitest** para pruebas; ESLint + Prettier; `vue-tsc` para tipos.
- QR en web: `html5-qrcode` (o `@zxing/browser`); en el APK: plugin nativo de escaneo de
  Capacitor (ML Kit). Ambos detrás de una misma interfaz `lectorQR`.
- Exportación: CSV propio (sin librería), Excel con SheetJS (`xlsx`), PDF con `jspdf` +
  `jspdf-autotable`. Cargar Excel/PDF con `import()` dinámico para no pesar en el arranque.
- Montos en soles redondeados a 2 decimales **solo al mostrar/exportar**; los cálculos
  internos trabajan en céntimos (enteros) para evitar errores de coma flotante.

---

## Arquitectura (capas)

```
frontend/src/
  dominio/        ← TypeScript puro, sin Vue: tipos, cálculos de pago, conciliación,
                    agregaciones de la pre-planilla. 100 % probado.
  integracion/
    fuentePlanilla/ ← interfaz + cliente HTTP + mapeo de campos + filtros
    destinoERP/     ← interfaz + modelo canónico + perfiles de mapeo + cola de envíos
  adaptadores/    ← lectorQR (web/nativo), exportadores (CSV/Excel/PDF)
  stores/         ← Pinia: sesion (rol), configuracion, trabajadores, marcajes, horas,
                    partes, reporte
  vistas/
    campo/        ← interfaz de usuario de campo (layout móvil, barra inferior)
    admin/        ← interfaz de administrador (layout con menú lateral)
  componentes/    ← piezas reutilizables (botón grande, buscador de trabajador, tabla…)

backend/                 ← APIs simuladas que el frontend llama por HTTP (sin BD)
  planilla/              ← trabajadores y catálogos con campos "ajenos", latencia, errores
  erp/                   ← recepción de paquetes: acuse, rechazos, caídas temporales
  datos/                 ← generador de datos sintéticos con semilla fija

docs/                    ← plan y documentación
```
Backend propuesto: Node + TypeScript con un framework HTTP ligero (Hono), desplegable como
funciones en Vercel junto al frontend. Se decide al empezar la Fase 2.

Rutas separadas por rol (`/campo/...`, `/admin/...`) con un *guard* que solo mira el rol
elegido en la sesión de la demo (no es seguridad real).

Regla: las vistas llaman a stores; los stores llaman a `dominio/` y `adaptadores/`;
`dominio/` no importa nada de Vue ni del navegador.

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

### Fase 0 — Andamiaje y CI
- [x] Proyecto Vite + Vue 3 + TS, Vue Router, Pinia, Vitest, ESLint, Prettier (en `frontend/`).
- [x] Scripts: `dev`, `build`, `test`, `test:watch`, `lint`, `lint:ci`, `type-check`, `format:check`.
- [x] GitHub Actions: lint + formato + tipos + tests + build en cada push.
- [x] Repo privado en GitHub (`gh repo create … --private --source . --remote origin --push`).
- [x] Actualizar `CLAUDE.md` con los comandos reales.
- [x] Estructura `frontend/`, `backend/`, `docs/`.

**Listo cuando**: CI en verde con una prueba trivial. ✅ (2026-12-05)

### Fase 1 — Dominio y cálculos (sin interfaz)
- [x] Tipos del modelo de datos (incluye usuario/rol, contexto de labor, jaba por SKU, log).
- [x] Motor de lecturas del marcaje: clasificar lectura (trabajador / SKU), grupo por
      trabajador, SKU repetido, SKU de otro trabajador, sin trabajador, trabajador no activo,
      vencimiento opcional del grupo por tiempo.
- [x] Horas trabajadas a partir de ingreso/salida (incluye cruce de medianoche).
- [x] Cálculo de pago: destajo, jornal, mixto (+ interfaz para "por tramos").
- [x] Conciliación con tolerancia, incluidos los casos borde.
- [x] Agregación de la pre-planilla: por trabajador, y resúmenes por fundo, lote y centro de costo.
- Movido a la Fase 2 (va en `backend/datos`, junto con el backend): generador de datos de
  ejemplo y los dos usuarios demo.

**Listo cuando**: pruebas en verde de todas las fórmulas y casos borde. ✅ (2026-12-05, 49 pruebas)

### Fase 2 — Estado, persistencia y adaptador
- [ ] Backend (Hono): generador de datos de ejemplo con semilla fija (≈ 1 empresa, 2 fundos,
      6 lotes, 40 trabajadores con algunos cesados/de vacaciones, catálogos de actividades y
      labores, 1 semana de jabas y horas) y los **dos usuarios demo** (admin y campo).
- [ ] Stores Pinia con persistencia en `localStorage` versionada.
- [ ] "Restaurar datos de ejemplo".
- [ ] **Motor de mapeo** (puro, con pruebas): inferir esquema de un JSON, aplicar perfil,
      convertir tipos, validar obligatorios, comparar esquemas (huella).
- [ ] `fuentePlanilla`: interfaz `consultar(filtros)`, `buscarPorIdentificador()`; cliente
      HTTP + perfil de mapeo (fijo por ahora; editable visualmente en la Fase 8b) + filtros.
- [ ] `backend/planilla`: API simulada con latencia (300–800 ms),
      estados (activo/cesado/vacaciones), otras labores (para mostrar el filtrado) y errores.

**Listo cuando**: pruebas del adaptador y de que el estado sobrevive a recargar la página.

### Fase 3 — Ingreso con usuarios demo y los dos layouts
- [ ] Pantalla de ingreso con las credenciales de los dos usuarios demo; el rol abre su interfaz.
- [ ] Layout **campo**: móvil, barra inferior (Inicio · Marcar · Horas · Parte).
- [ ] Layout **admin**: menú lateral (Tablero · Configuración · Trabajadores · Conciliación ·
      Pre-planilla), adaptable a tablet.
- [ ] Estilo visual común (paleta, tipografía, componentes base) para que ambas se vean como
      un mismo producto.

**Listo cuando**: se entra con cada rol y se navega por pantallas vacías de cada interfaz.

### Fase 4 — Admin: Configuración y Trabajadores
- [ ] Configuración: estructura (empresa/fundo/lote/centro de costo/campaña), tipos de
      planilla, tipos de pago, tarifas, meta, bono, peso, tolerancia; validaciones.
- [ ] Botón "Restaurar datos de ejemplo".
- [ ] Trabajadores: "consulta a RR.HH." con estado de carga y error simulado; filtros por
      estado, tipo de planilla y tipo de pago; búsqueda por código o nombre.

**Listo cuando**: se puede editar todo, recargar y ver los cambios; restaurar funciona.

### Flujo de marcaje por escaneo (definido con Ronaldo, 2026-12-05)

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
- [ ] Cuándo y quién puede **eliminar jabas** (deshacer inmediato en campo vs. anulación
      con motivo desde admin).
- [ ] **Logs / auditoría**: registrar cada lectura (válida o rechazada), cada eliminación y
      anulación con usuario, dispositivo, hora y motivo; visible en admin. Las jabas
      eliminadas no se borran: se marcan como anuladas.

### Fase 5 — Campo: Marcaje de jabas (pantalla estrella)
- [ ] Inicio de labor: fundo → lote → centro de costo → actividad → labor. Escaneo continuo: QR del trabajador → SKU de jabas → siguiente
      trabajador (ver "Flujo de marcaje"). Ingreso manual como respaldo.
- [ ] Confirmación visual y sonora por lectura (aceptada / repetida / rechazada) y contador
      de jabas del trabajador en curso.
- [ ] Bloquear trabajadores no activos con mensaje explicativo.
- [ ] Deshacer el último registro; lista de marcajes del día con totales por lote.
- [ ] Generar e imprimir fotochecks de ejemplo con QR (para poder probar el escaneo).

**Listo cuando**: se marca desde el celular escaneando un fotocheck de ejemplo.

### Fase 6 — Campo: Horas, Parte diario y Mi resumen
- [ ] Horas: ingreso/salida o total por trabajador y día; cálculo automático del total.
- [ ] Aviso si un trabajador tiene jabas pero no horas (necesarias para jornal/mixto).
- [ ] Parte diario del encargado por lote (personas, jabas estimadas, centro de costo).
- [ ] Inicio / Mi resumen del día: jabas por lote, personas marcadas, pendientes.

**Listo cuando**: la jornada completa de campo se registra solo desde el celular.

### Fase 7 — Admin: Tablero y Conciliación
- [ ] Tablero del día: jabas y kg estimados por fundo/lote, avance contra la meta, alertas
      (lotes a revisar, trabajadores sin horas).
- [ ] Conciliación por fecha y lote: estimado vs. marcado, diferencia %, OK/Revisar.

**Listo cuando**: lo marcado en la interfaz de campo se refleja al instante en el tablero.

### Fase 8 — Admin: Enviar a reporte y pre-planilla
- [ ] Botón **Enviar a reporte** (por fecha o rango) que guarda el snapshot.
- [ ] Pre-planilla por trabajador: jabas, kg estimados, horas, tipo de planilla, tipo de pago,
      monto bruto referencial. Aviso visible de "cálculo referencial, sin reglas legales".
- [ ] Resúmenes por fundo, lote y centro de costo.
- [ ] Exportar CSV, Excel y PDF.

**Listo cuando**: el flujo 1→6 completo funciona con los datos de ejemplo.

### Fase 8b — Mapeador visual y envío al ERP
- [ ] Lienzo de relaciones (Vue Flow): cargar API, inferir campos y tipos, arrastrar
      relaciones, sugerencias, transformaciones, equivalencia de valores, obligatorios,
      vista previa, guardar perfil, aviso de cambio de esquema, exportar/importar.
- [ ] Usar el mismo mapeador para la **entrada** (API de planilla), reemplazando el perfil
      fijo de la Fase 2.
- [ ] Modelo canónico del paquete de cosecha + `destinoERP` (interfaz `probar()`, `enviar()`).
- [ ] Perfiles de ejemplo: genérico REST/JSON, plantilla de importación (CSV/Excel), estilo SAP.
      Pruebas: mismo paquete + perfil → salida esperada.
- [ ] Cola de envíos con id único, reintentos, estados y funcionamiento sin conexión.
- [ ] API de ERP simulada (acuse, rechazo por validación, caída temporal).
- [ ] Admin → Integraciones: configurar fuente y destino, probar conexión, bitácora de envíos.

**Listo cuando**: un reporte enviado llega a la API simulada con el formato del conector
elegido, y un fallo de red se reintenta sin duplicar.

### Fase 9 — Tour, PWA y publicación web
- [ ] Recorrido guiado de ~1 minuto **por rol** (campo y admin), saltable, que no se repite.
- [ ] PWA: manifiesto, íconos, funcionamiento sin conexión.
- [ ] Despliegue en Vercel (sitio estático).

### Fase 10 — APK con Capacitor
- [ ] Capacitor + plataforma Android; lector QR nativo detrás de `lectorQR`.
- [ ] Abre por defecto en la interfaz de campo; permite cambiar a administrador.
- [ ] Workflow de GitHub Actions que compila el APK (debug firmado o release con keystore en
      *secrets*) y lo publica como **Release** al crear un tag `v*`.

**Listo cuando**: el APK descargado de la Release se instala y escanea en un celular real.

### Fase 11 — Cierre
- [ ] README final: problema, decisiones, diagrama del flujo, cómo correrlo en un comando,
      enlaces a demo y APK.
- [ ] Licencia MIT; revisión "clean room" (nombres neutros, solo datos sintéticos).
- [ ] Capturas de ambas interfaces (campo en el celular/APK y admin en escritorio).
- [ ] Video corto del flujo completo: marcar en el APK → verlo en el panel admin →
      conciliar → pre-planilla exportada.
- [ ] Sección "Cómo escala": otras labores, apuntar a APIs reales de planilla y de ERP,
      agregar conectores de otros ERPs, usuarios reales, demos 02–04 de la suite.
- [ ] Repo público; enlaces en el caso `cosecha-registro-campo` del CMS del portafolio.

---

## Orden y dependencias
```
F0 → F1 → F2 → F3 → F4 → F5 → F6 → F7 → F8 → F9 → F10 → F11
           (F1 y F2 son la base; F5–F7 podrían reordenarse, F8 necesita las tres)
```
Hitos para mostrar:
- **Al cerrar F5**: marcaje con QR en el celular; se puede desplegar en Vercel ya.
- **Al cerrar F7**: las dos interfaces conectadas (campo marca → admin lo ve y concilia).
- **Al cerrar F10**: APK instalable; es el cierre de la vitrina.
