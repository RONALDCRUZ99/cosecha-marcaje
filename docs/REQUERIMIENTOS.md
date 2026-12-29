# PickLog — Requerimientos funcionales y no funcionales

> Versión 1.0 · 2026-12-29. Sacados de lo construido y decidido en [`PLAN.md`](PLAN.md),
> [`../PRODUCT.md`](../PRODUCT.md) y [`../DESIGN.md`](../DESIGN.md). No agrega alcance nuevo.
> Estado: **Hecho** (implementado y con pruebas o revisado), **Pendiente** (falta), **Por decidir**
> (implementado con un valor por defecto; falta la decisión de negocio).

**Alcance:** PickLog es un sistema de **control** de la cosecha a destajo: registra cada jaba por
escaneo, la concilia con el parte del encargado y entrega el conteo a la planilla y al ERP de la
empresa. **No procesa la planilla**: la pre-planilla es referencial y no aplica reglas legales.
Demo con datos sintéticos; solo labor de cosecha.

**Actores:** encargado de cuadrilla / marcador (campo, APK o web móvil) · administración (oficina,
web) · API de planilla y API del ERP (sistemas externos).

---

## 1. Requerimientos funcionales

### Campo (encargado)

| ID | Requerimiento | Estado |
|---|---|---|
| RF-01 | Iniciar la labor eligiendo fundo → lote → centro de costo → actividad → labor; ese contexto queda fijo para todas las lecturas hasta cambiarlo y se guarda en cada jaba. Los pasos con una sola opción se eligen solos. | Hecho |
| RF-02 | Escanear el fotocheck del trabajador (DNI, código u otro identificador configurable) para abrir su grupo de jabas. | Hecho |
| RF-03 | Escanear el SKU de cada jaba; cada SKU cuenta **una sola vez** aunque la etiqueta esté en ambos lados. Un nuevo fotocheck cierra el grupo anterior. | Hecho |
| RF-04 | Distinguir el tipo de lectura (fotocheck o jaba) por formato o prefijo configurable. | Hecho |
| RF-05 | Mostrar el resultado de cada lectura: Sumó, Repetida (no suma), Rechazada (con motivo) o Trabajador listo; con aviso visual, sonoro y por vibración. | Hecho |
| RF-06 | Rechazar una jaba sin trabajador escaneado y un trabajador no activo, y dejarlo en la bitácora. | Hecho |
| RF-07 | Mostrar el contador de jabas del trabajador en curso y su avance frente a la meta. | Hecho |
| RF-08 | Deshacer la última lectura, nombrando la jaba. | Hecho |
| RF-09 | Leer con cámara, PDA (intent configurable), escáner USB/Bluetooth (teclado/HID) o ingreso manual, con una sola interfaz de lector. | Hecho (falta probar en equipos reales, ver RNF-14) |
| RF-10 | Registrar horas de ingreso y salida por trabajador, con cruce de medianoche. | Hecho |
| RF-11 | Registrar el parte diario por lote: personas y jabas estimadas. | Hecho |
| RF-12 | Ver el resumen del día del dispositivo. | Hecho |
| RF-13 | Imprimir fotochecks y etiquetas de jaba de ejemplo. | Hecho |

### Administración (oficina)

| ID | Requerimiento | Estado |
|---|---|---|
| RF-14 | Tablero del día: jabas, kilos estimados, trabajadores, monto referencial, jabas por hora y por día, lotes con su conciliación y alertas. | Hecho |
| RF-15 | Conciliar por fecha y lote lo escaneado contra el parte: diferencia % y estado **Cuadra / Revisar** según la tolerancia; filtro «solo lo que no cuadra». Casos borde: estimado 0, lote sin parte, parte sin marcajes. | Hecho |
| RF-16 | Pre-planilla **referencial** por trabajador (destajo, jornal o mixto) con resúmenes por fundo, lote y centro de costo; exportar CSV, Excel y PDF. | Hecho |
| RF-17 | «Enviar a reporte»: guarda una foto (snapshot) con los parámetros usados, para que un cambio de configuración no altere lo enviado. | Hecho |
| RF-18 | Enviar el reporte al ERP, reintentar y anular; historial con acuse o errores del ERP. | Hecho |
| RF-19 | Consultar trabajadores (desde la API de planilla) con búsqueda y filtros. | Hecho |
| RF-20 | Configurar parámetros (tarifas, meta, bono, peso por jaba, tolerancia, identificador del trabajador), validados en el servidor con errores por campo. | Hecho |
| RF-21 | Anular jabas con motivo; las anuladas se marcan, no se borran. | Hecho · reglas definitivas **Por decidir** |
| RF-22 | Bitácora de auditoría: ingresos, sincronizaciones, lecturas aceptadas y rechazadas, anulaciones, reportes y envíos. | Hecho |

### Integración

| ID | Requerimiento | Estado |
|---|---|---|
| RF-23 | Consumir la API de planilla (autenticación, paginación) y quedarse solo con lo que interesa: activos, labor cosecha, fundo y campaña. | Hecho |
| RF-24 | Mapeador visual (estilo vista de modelo de Power BI): unir campos de la API con los de PickLog, con sugerencias por nombre y tipo. | Hecho |
| RF-25 | Validar tipos en cada relación (compatible / convertible con transformación / incompatible) y marcar obligatorios sin relación. | Hecho |
| RF-26 | Transformaciones (formatos de fecha, céntimos → decimal, ceros a la izquierda…) y equivalencias de valores (p. ej. «A» = activo). | Hecho |
| RF-27 | Vista previa del registro exactamente como se enviará, antes de guardar el perfil. | Hecho |
| RF-28 | Guardar el perfil con la huella del esquema y avisar cuando la API cambie (campo nuevo, quitado o de otro tipo). | Hecho |
| RF-29 | Exportar e importar perfiles de mapeo como JSON. | Hecho |

### Reglas de negocio por decidir

| ID | Pregunta | Valor actual por defecto |
|---|---|---|
| RN-01 | Tiempo máximo entre el fotocheck y sus jabas | Sin límite (parámetro `minutosMaxGrupo`) |
| RN-02 | Jaba ya registrada para otro trabajador u otro día | Se rechaza y queda en la bitácora |
| RN-03 | Quién y cuándo puede eliminar jabas | Siempre con motivo; campo anula solo las suyas, admin cualquiera; nadie anula un día ya enviado al ERP |

---

## 2. Requerimientos no funcionales

| ID | Categoría | Requerimiento | Estado |
|---|---|---|---|
| RNF-01 | Disponibilidad sin red | El campo funciona sin conexión: cada lectura responde al instante y se guarda en el equipo; la cola se sincroniza sola. El cambio de día conserva lo no enviado. | Hecho |
| RNF-02 | Integridad | Nada se cuenta dos veces: recepción por lotes idempotente desde los dispositivos y envío al ERP con id único; un reintento nunca duplica. | Hecho |
| RNF-03 | Exactitud | Montos calculados en céntimos enteros; se redondea a 2 decimales solo al mostrar o exportar. | Hecho |
| RNF-04 | Trazabilidad | Toda lectura (también las rechazadas), anulación y envío queda en la bitácora con fecha, usuario y dispositivo. | Hecho |
| RNF-05 | Usabilidad en campo | Una tarea por pantalla, textos cortos sin jerga, objetivos táctiles de 48–56 px (uso con guantes y una mano). | Hecho |
| RNF-06 | Legibilidad al sol | Contraste AAA en la interfaz de campo; el resultado no depende solo del color (también texto, sonido y vibración). | Hecho |
| RNF-07 | Accesibilidad | Administración con WCAG 2.2 AA como mínimo; el mapeador tiene vista en lista accesible. | Hecho |
| RNF-08 | Adaptabilidad | Campos, catálogos, filtros, conexión y formato de salida se configuran; el código no conoce los nombres de campo de ninguna empresa. | Hecho |
| RNF-09 | Compatibilidad | Celulares Android, PDAs de cualquier marca y escáneres USB/Bluetooth; panel web responsive (escritorio, tableta y celular). | Hecho |
| RNF-10 | Seguridad | Acceso por rol (campo / administración) validado en el servidor; claves de las APIs externas y perfiles solo en el backend, nunca en el APK. | Hecho (usuarios demo, no es autenticación de producción) |
| RNF-11 | Resiliencia | Las APIs externas pueden tardar o caerse: reintentos, estados pendiente / enviado / rechazado y errores guardados. | Hecho |
| RNF-12 | Mantenibilidad | Dominio en TypeScript puro compartido por backend y frontend, con pruebas; CI con lint, tipos y pruebas por carpeta. | Hecho |
| RNF-13 | Despliegue | Un solo servicio Docker (el backend sirve la web); APK compilado en GitHub Actions y publicado como Release. | Hecho |
| RNF-14 | Validación en campo | El APK se instala y marca en un celular, una PDA y con un escáner Bluetooth reales. | Pendiente |
| RNF-15 | Honestidad | Datos sintéticos y montos referenciales rotulados en pantalla; sin nombres de empresas ni ERPs propietarios (clean room). | Hecho |
| RNF-16 | Idioma y formato | Español (Perú), soles (S/), fechas día/mes/año, números tabulares. | Hecho |

---

## 3. Fuera de alcance (en la demo)

- Otras labores además de cosecha (el diseño lo permite; no se implementa).
- Cálculo de planilla legal (beneficios, descuentos, leyes laborales).
- Protocolos distintos de REST/JSON y CSV/Excel (SOAP/XML, SFTP): requieren un adaptador nuevo.
