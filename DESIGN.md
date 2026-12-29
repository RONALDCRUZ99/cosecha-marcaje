---
name: PickLog
description: Registro de cosecha y datos. App de trabajo de campo moderna y limpia, con el escaneo como centro y un solo color de marca para lo que se toca.
colors:
  fondo: "#f2f4f3"
  fondo-hundido: "#e7ebe9"
  superficie: "#ffffff"
  superficie-2: "#f6f8f7"
  borde: "#e3e7e5"
  borde-campo: "#7d8a83"
  texto: "#111a16"
  texto-2: "#424c47"
  texto-inverso: "#ffffff"
  accion: "#16603e"
  accion-presion: "#0f4a2f"
  accion-suave: "#e3f3ea"
  marca-bosque: "#1f4d37"
  marca-hoja: "#4e9a31"
  ok: "#145230"
  ok-fondo: "#e3f3ea"
  repetida: "#664400"
  repetida-fondo: "#fcefd2"
  rechazo: "#842513"
  rechazo-fondo: "#fde4df"
  cola: "#3c4741"
  cola-fondo: "#e7ebe9"
  dato: "#1d679e"
  dato-fondo: "#e2eefa"
typography:
  conteo:
    fontFamily: "Manrope, Segoe UI, system-ui, sans-serif"
    fontSize: "2.5rem"
    fontWeight: 800
    lineHeight: 1
    letterSpacing: "-0.03em"
    fontFeature: "tnum"
  headline:
    fontFamily: "Manrope, Segoe UI, system-ui, sans-serif"
    fontSize: "1.75rem"
    fontWeight: 800
    lineHeight: 1.15
    letterSpacing: "-0.02em"
  title:
    fontFamily: "Manrope, Segoe UI, system-ui, sans-serif"
    fontSize: "1.375rem"
    fontWeight: 800
    lineHeight: 1.15
  title-s:
    fontFamily: "Manrope, Segoe UI, system-ui, sans-serif"
    fontSize: "1.0625rem"
    fontWeight: 800
    lineHeight: 1.25
  body:
    fontFamily: "Manrope, Segoe UI, system-ui, sans-serif"
    fontSize: "1.0625rem"
    fontWeight: 500
    lineHeight: 1.45
    fontFeature: "tnum"
  body-s:
    fontFamily: "Manrope, Segoe UI, system-ui, sans-serif"
    fontSize: "0.9375rem"
    fontWeight: 600
    lineHeight: 1.45
  label:
    fontFamily: "Manrope, Segoe UI, system-ui, sans-serif"
    fontSize: "0.8125rem"
    fontWeight: 700
    lineHeight: 1.45
  mono:
    fontFamily: "JetBrains Mono, ui-monospace, Cascadia Mono, monospace"
    fontSize: "0.8125rem"
    fontWeight: 400
    letterSpacing: "0"
    fontFeature: "tnum"
rounded:
  s: "10px"
  m: "12px"
  l: "18px"
  pildora: "999px"
spacing:
  e-1: "4px"
  e-2: "8px"
  e-3: "12px"
  e-4: "16px"
  e-5: "20px"
  e-6: "24px"
  e-8: "32px"
  e-10: "40px"
components:
  boton-principal:
    backgroundColor: "{colors.accion}"
    textColor: "{colors.texto-inverso}"
    rounded: "{rounded.m}"
    padding: "0 20px"
    height: "48px"
  boton-principal-hover:
    backgroundColor: "{colors.accion-presion}"
  boton-campo:
    backgroundColor: "{colors.accion}"
    textColor: "{colors.texto-inverso}"
    rounded: "{rounded.m}"
    height: "58px"
    width: "100%"
  boton-secundario:
    backgroundColor: "{colors.superficie}"
    textColor: "{colors.texto}"
    rounded: "{rounded.m}"
    padding: "0 20px"
    height: "48px"
  boton-texto:
    backgroundColor: "transparent"
    textColor: "{colors.accion}"
    rounded: "{rounded.m}"
    padding: "0 12px"
    height: "48px"
  boton-texto-hover:
    backgroundColor: "{colors.accion-suave}"
  boton-desactivado:
    backgroundColor: "{colors.fondo-hundido}"
    textColor: "{colors.texto-2}"
  boton-escanear:
    backgroundColor: "{colors.accion}"
    textColor: "{colors.texto-inverso}"
    rounded: "{rounded.pildora}"
    size: "68px"
  tarjeta:
    backgroundColor: "{colors.superficie}"
    textColor: "{colors.texto}"
    rounded: "{rounded.l}"
    padding: "16px"
  cuadro-icono:
    backgroundColor: "{colors.accion-suave}"
    textColor: "{colors.accion}"
    rounded: "{rounded.m}"
    size: "40px"
  mosaico:
    backgroundColor: "{colors.superficie-2}"
    textColor: "{colors.texto}"
    rounded: "{rounded.m}"
    padding: "8px 12px"
  campo-texto:
    backgroundColor: "{colors.superficie}"
    textColor: "{colors.texto}"
    rounded: "{rounded.m}"
    padding: "0 16px"
    height: "56px"
  estado-ok:
    backgroundColor: "{colors.ok-fondo}"
    textColor: "{colors.ok}"
    typography: "{typography.label}"
    rounded: "{rounded.pildora}"
    padding: "4px 10px 4px 8px"
  estado-repetida:
    backgroundColor: "{colors.repetida-fondo}"
    textColor: "{colors.repetida}"
    typography: "{typography.label}"
    rounded: "{rounded.pildora}"
    padding: "4px 10px 4px 8px"
  estado-rechazo:
    backgroundColor: "{colors.rechazo-fondo}"
    textColor: "{colors.rechazo}"
    typography: "{typography.label}"
    rounded: "{rounded.pildora}"
    padding: "4px 10px 4px 8px"
  estado-cola:
    backgroundColor: "{colors.cola-fondo}"
    textColor: "{colors.cola}"
    typography: "{typography.label}"
    rounded: "{rounded.pildora}"
    padding: "4px 10px 4px 8px"
  barra-inferior:
    backgroundColor: "{colors.superficie}"
    height: "68px"
  pestana:
    backgroundColor: "transparent"
    textColor: "{colors.texto-2}"
    typography: "{typography.label}"
  pestana-activa:
    textColor: "{colors.accion}"
  riel-item-activo:
    backgroundColor: "{colors.accion-suave}"
    textColor: "{colors.accion}"
    rounded: "{rounded.m}"
  control-select:
    backgroundColor: "{colors.superficie}"
    textColor: "{colors.texto}"
    rounded: "{rounded.m}"
    padding: "0 40px 0 12px"
    height: "48px"
  bloque:
    backgroundColor: "{colors.superficie}"
    textColor: "{colors.texto}"
    rounded: "{rounded.l}"
  cifra:
    backgroundColor: "{colors.superficie}"
    textColor: "{colors.texto}"
    rounded: "{rounded.l}"
    padding: "16px"
  aviso-info:
    backgroundColor: "{colors.cola-fondo}"
    textColor: "{colors.cola}"
    rounded: "{rounded.m}"
    padding: "12px 16px"
  aviso-error:
    backgroundColor: "{colors.rechazo-fondo}"
    textColor: "{colors.rechazo}"
    rounded: "{rounded.m}"
    padding: "12px 16px"
  aviso-ok:
    backgroundColor: "{colors.ok-fondo}"
    textColor: "{colors.ok}"
    rounded: "{rounded.m}"
    padding: "12px 16px"
  aviso-alerta:
    backgroundColor: "{colors.repetida-fondo}"
    textColor: "{colors.repetida}"
    rounded: "{rounded.m}"
    padding: "12px 16px"
  grafico-barra:
    backgroundColor: "{colors.dato}"
    rounded: "6px"
  tooltip-grafico:
    backgroundColor: "{colors.texto}"
    textColor: "{colors.texto-inverso}"
    typography: "{typography.label}"
    rounded: "{rounded.s}"
    padding: "8px 12px"
---

# Design System: PickLog

## Overview

**Creative North Star: "Moderno operativo"**

PickLog es una app de trabajo de campo moderna y limpia, en la línea de las buenas apps operativas actuales (equipos de distribución, CRM de obra, control de asistencia): tarjetas blancas redondeadas sobre un gris frío muy claro, íconos de línea dentro de un cuadro con el tinte de su tono, estados como pastillas y un solo color de marca, el verde, para lo que se toca. El encargado de cuadrilla la usa de pie, a pleno sol, con guantes y una mano libre, así que el escaneo es literalmente el centro de la app: un botón redondo y elevado en medio de la barra inferior.

Lo que la hace propia del dominio, y no una plantilla: el medidor semicircular de jabas contra la meta del día, la franja de la última lectura que se lee de lejos, los estados de lectura con su tono (sumó, repetida, rechazada, en el equipo) y los códigos en monoespaciada (DNI, SKU, lote, centro de costo).

Dirección elegida por el autor el 2026-12-29 a partir de referencias de Behance (sistemas de campos, apps de distribución y CRM web). Reemplaza al mundo anterior «app de consumo cálida» (arcilla y tarjetas con borde tibio).

**Key Characteristics:**
- Gris frío muy claro de fondo y tarjetas blancas sin borde: el contraste entre ambos las separa. Dentro de una tarjeta, mosaicos y filas en `superficie-2`.
- Íconos de línea (Lucide) dentro de un cuadro redondeado con el tinte de su tono; cada fila de lista empieza con uno.
- Estados como pastillas redondas de tinte, con ícono y palabra; la última lectura, como franja sólida.
- Un solo color de marca (verde de acción) en botones, ítem activo, foco, enlaces y el botón de escaneo.
- Manrope en peso alto para la interfaz; JetBrains Mono para identificadores; cifras tabulares en todo conteo.
- Contraste de texto AAA (7:1) en la interfaz de campo, medido.
- Movimiento corto (140 ms, salida suave, sin rebote); con movimiento reducido se anula.

## Colors

Neutros fríos (gris verdoso muy claro, blanco, carbón), un verde de marca profundo y cuatro tonos de estado, cada uno con su tinte.

### Primary
- **Verde de acción** (accion): botón principal, botón central de escaneo, ítem activo (texto), foco, cursor, enlaces, conteo del medidor y avatar del trabajador. Texto blanco encima a 7.6:1.
- **Verde de acción presionado** (accion-presion): hover del botón principal y del de escaneo.
- **Verde de acción suave** (accion-suave): tinte del ítem activo del riel, de los cuadros de ícono por defecto y hover de botones de texto.

### Secondary
- **Verde bosque** (marca-bosque) y **Verde hoja** (marca-hoja): pertenecen al logotipo y al isotipo. Viven en los SVG de `Logos/`; la interfaz no los usa como colores de componente.

### Tertiary (estados)
- **Registrada / Sumó** (ok sobre ok-fondo, 8.0:1). En la franja de última lectura, `ok` sólido con texto blanco.
- **Repetida** (repetida sobre repetida-fondo, 7.7:1): ámbar oscuro. La jaba ya estaba contada; no suma. En la franja, tinte (no cambia la cuenta).
- **Rechazada** (rechazo sobre rechazo-fondo, 7.7:1): rojo óxido. En la franja, sólido con texto blanco. También errores de formulario.
- **En el equipo** (cola sobre cola-fondo, 8.1:1): gris pizarra. Lecturas que esperan señal, «Sin horas», «Sin parte».

### Datos
- **Azul de datos** (dato, 6.0:1 sobre blanco) y su tinte (dato-fondo): barras de los gráficos de una serie y cuadros de ícono de datos (kilos, demostración). No es un estado ni una acción.

### Neutral
- **Gris de fondo** (fondo): fondo de toda pantalla, `theme-color` y pantalla de arranque.
- **Gris hundido** (fondo-hundido): pista del medidor, botón desactivado, tinte de «en el equipo».
- **Blanco** (superficie): tarjetas, bloques, cifras, barra inferior, riel lateral, campos.
- **Blanco 2** (superficie-2): mosaicos, filas de «requiere atención» y pastillas neutras dentro de una tarjeta.
- **Divisor** (borde): divisores de 1 px dentro de tarjetas y borde del botón secundario. Decorativo.
- **Borde de campo** (borde-campo): límite de inputs (3.6:1 sobre blanco).
- **Carbón** (texto, 16.1:1 sobre fondo) y **Carbón medio** (texto-2, 8.1:1 sobre fondo, 8.9:1 sobre blanco).

### Named Rules
**La Regla del Color de Marca.** El verde de acción es la marca y pinta lo que se toca o identifica al trabajador en curso: botones, ítem activo, escaneo, medidor, avatar. Nunca decora ni marca un estado de dato del panel.

**La Regla del Tinte.** Un estado se lee por tono, ícono y palabra, nunca solo por color. En listas y tablas, pastilla de tinte; solo la franja de última lectura usa el sólido (sumó y rechazo).

**La Regla de la Serie Única.** Un gráfico muestra una sola serie, en azul de datos y sin leyenda. Lo destacado lleva contorno carbón de 2 px y su etiqueta; una referencia (promedio, meta) es una línea punteada con su pastilla, nunca un segundo color.

**La Regla del 7:1.** Todo texto de la interfaz de campo mide al menos 7:1 contra su fondo real; los límites de inputs, al menos 3:1. Un color nuevo entra con su contraste medido.

## Typography

**Display / Body Font:** Manrope (con Segoe UI, system-ui, sans-serif), variable 200–800, alojada en el proyecto.
**Mono Font:** JetBrains Mono (con ui-monospace, Cascadia Mono, monospace), variable, alojada en el proyecto.

**Character:** Grotesca geométrica moderna, usada pesada (700–800) en títulos y cifras, con interletrado ligeramente apretado en lo grande. La monoespaciada aparece solo donde un carácter equivocado cuesta dinero: DNI, SKU, códigos y usuarios.

### Hierarchy
- **Conteo** (800, 40 px dentro del medidor; 76 px si no hay meta, -0.03em): las jabas del trabajador.
- **Headline** (800, 28 px, -0.02em): título de página del panel.
- **Title** (800, 22 px): título de pantalla de campo («Marcaje») y la palabra de la última lectura.
- **Title S** (800, 17 px): títulos de tarjeta y de sección; nombre del trabajador; lugar de trabajo.
- **Body** (500, 17 px) y **Body S** (600, 15 px): texto base y apoyo.
- **Label** (700, 13 px): pastillas, pestañas, etiquetas de cifra, detalles y horas. 13 px es el piso del sistema.
- **Mono** (13 px dentro de texto; 17 px y mayúsculas en el campo manual).

### Named Rules
**La Regla de la Cifra Tabular.** Todo número que cambia o se compara usa cifras tabulares (activadas en el `body`) y en tablas se alinea a la derecha. Los identificadores van en mono; los conteos, no. Los porcentajes llevan un decimal y signo cuando son variación («+1.0 %»).

## Layout

Campo: columna única de 34 rem como máximo, 16 px de margen lateral, tarjetas separadas por 12 px. El contenido reserva 100 px abajo para la barra inferior. Espaciado en base 4.

Panel: desde 960 px, riel lateral blanco de 288 px fijo (sticky, `align-self: start`) y contenido con 32 px de margen; debajo de 960 px, cabecera con logotipo y barra inferior de cinco pestañas. Las páginas son una pila de bloques con 16–20 px entre piezas. El tablero se arma así: cuatro cifras en mosaico (2×2 en celular), luego «Jabas por hora» junto a «Requiere atención» (1.6 : 1 desde 1100 px), la tabla por lote y el gráfico por día con su promedio.

En pantallas bajas (alto ≤ 700 px) el marcaje se compacta: separación de 8 px, rellenos de 12 px, la línea guía del trabajador se oculta. Los controles conservan su tamaño.

**La Regla de la Confirmación Visible.** La franja de última lectura se ve entera sin desplazar en cualquier alto de pantalla.

## Elevation & Depth

Plano. La profundidad la da el contraste blanco sobre gris, no el borde ni la sombra. La única sombra (`0 1px 2px rgb(17 26 22 / 0.06), 0 8px 24px rgb(17 26 22 / 0.08)`) es para lo que flota de verdad: la barra inferior fija, el botón central de escaneo y la tarjeta del recorrido guiado.

**La Regla de lo que Flota.** Una tarjeta nunca lleva sombra.

## Shapes

Tarjetas, bloques y cifras: 18 px. Botones, campos, avisos, mosaicos, ítems del riel y cuadros de ícono: 12 px (10 px en los cuadros chicos de lista). Pastillas de estado, avatar y botón de escaneo: redondos. Barras del gráfico: 6 px solo arriba. Sin bordes en tarjetas; bordes de 1 px solo en inputs (borde de campo) y en el botón secundario (divisor).

## Components

### Buttons
- **Principal:** verde de acción sólido, texto blanco 700, 48 px de alto mínimo, radio 12 px, ícono de 22 px a la izquierda.
- **Campo:** 58 px, 17 px a 800, a todo el ancho («Ingresar código a mano», «Empezar a marcar»).
- **Secundario:** blanco con borde divisor de 1 px; en hover el borde pasa a borde de campo.
- **Texto:** transparente en verde de acción; hover con tinte verde.
- **Desactivado:** gris hundido con texto carbón medio. **Cargando:** giro de 18 px.
- **Escanear (firma):** círculo de 68 px en verde de acción, ícono de escaneo de 30 px, aro de 5 px del color de fondo y sombra flotante; sobresale 34 px por encima de la barra inferior. Abre la cámara si el equipo tiene; si no, el ingreso a mano. Desde otra pestaña, primero lleva al marcaje.

### Pastillas de estado (`PlEstado`)
Redondas, tinte del estado, texto del tono a 13 px y 700–800, ícono de 16 px. Registrada, Repetida, Rechazada, En el equipo; el texto puede cambiar («Trabajador», «Cuadra», «Sin parte») pero el tono sigue al estado. Las pastillas de dato del panel («Estimado», «+14 % vs. promedio») usan la clase `pastilla` en `superficie-2` o el tinte ok/rechazo.

### Cuadro de ícono (firma)
Ícono Lucide de 20 px (trazo 2) dentro de un cuadro de 40 px, radio 12 px, con el tinte de su tono (verde por defecto; dato, alerta, rechazo y estados según el caso). 56 px en las tarjetas de espera, 32–36 px en filas de lista.

### Cards / Containers
Blancas, radio 18 px, sin borde ni sombra, relleno de 16 px. Las listas en tarjeta tienen filas de 64 px con divisores de 1 px y cuadro de ícono a la izquierda.

### Inputs / Fields
Blancos, borde de campo de 1 px, radio 12 px, 56 px de alto en campo (48 px en el panel), texto de 17 px; etiqueta visible encima. Foco: contorno de 3 px en verde de acción. Error: borde y mensaje en rojo óxido.

### Navigation
- **Barra inferior de campo:** blanca, de ancho completo, 68 px más el área segura, con sombra flotante. Marcar · Horas · [Escanear] · Parte · Resumen. Pestañas con ícono de 24 px sobre etiqueta de 13 px a 700; la activa en verde de acción.
- **Barra inferior del panel (celular):** igual, sin botón central: Tablero · Cuadre · Planilla · Envíos · Más.
- **Riel lateral (panel desde 960 px):** blanco con divisor derecho; ítems de 44 px, radio 12 px, texto 15 px a 700 en carbón medio; el activo en tinte verde con texto verde. Pie con «Ver recorrido», acceso a campo y tarjeta de usuario (avatar verde redondo).

### Marcaje (firma de campo)
- **Barra superior:** «Marcaje» (22 px a 800) y la pastilla de conexión (con señal en tinte ok, sin señal en tinte repetida) con la cantidad por enviar.
- **Tarjeta de lugar:** cuadro de ícono de ubicación, fundo · lote (17 px a 800), centro de costo en mono y labor; botón «Cambiar» gris.
- **Tarjeta del trabajador:** avatar redondo verde con iniciales, nombre, DNI en mono y tipo de pago. Debajo, el medidor semicircular (pista gris hundido de 14 px, avance en verde de acción, conteo de 40 px dentro y «de N jabas») y dos mosaicos: faltan para la meta y avance del día. Sin meta, el conteo grande solo.
- **Franja de última lectura:** radio 18 px, cuadro de ícono translúcido, la palabra (22 px a 800), el código y el detalle con la hora. Sumó y rechazo en sólido con texto blanco; repetida y deshecha en tinte. Si la última lectura sumó una jaba del trabajador en pantalla, la franja trae «Deshacer» (el SKU va en el texto accesible). Entra con un paso de 140 ms.
- **Lecturas recientes:** lista en tarjeta con cuadro de ícono (jaba o persona, con el tinte del estado), código o nombre, hora y detalle, y la pastilla del estado.
- **Demostración:** tarjeta con cuadro de ícono azul, texto y «Simular una lectura» debajo.

### Cifras (panel)
Mosaicos blancos de 18 px separados por 12 px (`auto-fit`, mínimo 9.5 rem: 2×2 en celular, 4 en fila en escritorio). Cada uno: cuadro de ícono y pastilla arriba, nombre (13 px a 700) y valor (28 px a 800).

### Requiere atención (panel)
Bloque con filas en `superficie-2`: cuadro de ícono de alerta (rechazo si es grave, ámbar si no), título a 800, detalle de 13 px y enlace «Revisar». Sin pendientes, una fila ok: «Todo cuadra».

### Tablas (panel)
Encabezado de 13 px en carbón medio, filas con divisores de 1 px, cifras a la derecha con números tabulares, estados como pastillas. La diferencia fuera de tolerancia va en rojo óxido a 800. Bajo 640 px, las tablas apilables convierten cada fila en un bloque de dos columnas con etiqueta; las listas largas pasan a lista compacta. Nada queda cortado a la derecha.

### Avisos (panel y campo)
Dentro de la página, nunca modales: tinte del estado sin borde, radio 12 px, ícono de 20 px y texto de 15 px a 700.

### Gráfico de barras (`PlBarras`)
Una serie en azul de datos, barras con punta de 6 px ancladas a una línea base, al menos 2 px de aire. Solo el máximo y lo destacado llevan valor encima; lo destacado suma contorno carbón de 2 px. Línea de referencia opcional (promedio de los días anteriores) punteada con su pastilla a la derecha. Tooltip carbón al pasar o con foco. Debajo, una tabla equivalente para lectores de pantalla, contenida en la figura (`position: relative`) para que no estire la página.

### Confirmación en la fila
Una acción destructiva (anular un envío) se confirma en la misma fila, sin modal: pregunta en rojo óxido que dice qué pasará, botón secundario con el verbo y «Cancelar».

### Otras pantallas de campo
Heredan las piezas de `estilos/campo.css`: cabecera de pantalla, tarjeta blanca de 18 px, aviso de tinte e ícono, control de 56 px con etiqueta.
- **Inicio de labor:** franja de cinco pasos sobre gris hundido; el actual, placa blanca. Una pregunta por pantalla con opciones de 56 px; un paso con una sola opción se elige solo.
- **Resumen:** tres cifras en mosaico, envío al servidor, rechazadas y lista por trabajador.
- **Lector de cámara:** visor 4:3 en la misma pantalla, sin modal; errores de permiso en el visor con tinte rechazo.
- **Aviso de cada lectura:** cada resultado suena y vibra con su propio patrón.
- **Interruptores:** pista de 52 × 32 px; encendidos, verde de acción.
- **Hojas de impresión:** fotochecks CR80 de 86 × 54 mm y etiquetas de jaba con QR de 30 mm (lados A y B), borde de corte punteado y el rótulo «Demostración · datos sintéticos».

### Mapeador de campos (firma de Integración)
Vista de modelo al estilo Power BI, con Vue Flow.
- **Nodo de esquema:** tarjeta blanca de 300 px con borde de campo; cabecera en gris hundido (asa para arrastrar); filas de 44 px por campo con el nombre en mono, el tipo en palabras y un conector de 12 px.
- **Marcas de cambio de esquema:** «Nuevo» (tinte cola), «Ya no existe» tachado (tinte rechazo), «Antes texto» (tinte repetida).
- **Líneas:** color de su estado (ok, repetida, rechazo), 2 px si es compatible y 3 px si no; las no compatibles llevan etiqueta-chip con su tinte. Sugerencias punteadas en carbón medio con el chip «sugerida».
- **Editor de la relación:** panel de 22 rem a la derecha desde 1100 px; debajo en pantallas menores. Etiquetas visibles y el mismo chevron Lucide en los selectores.
- **Lienzo / Lista:** segmentado con `aria-pressed`; la Lista es la ruta accesible y la vista por defecto en celular.

## Do's and Don'ts

### Do:
- **Do** separar tarjetas por contraste (blanco sobre gris), sin borde ni sombra.
- **Do** empezar cada fila de lista y cada cifra con su cuadro de ícono de tinte.
- **Do** expresar todo estado con tono, ícono y palabra (pastilla de tinte; franja sólida solo para la última lectura).
- **Do** medir el contraste de cada texto nuevo de campo: 7:1 como mínimo; 3:1 para límites de inputs.
- **Do** usar 48 px como mínimo táctil y 56–68 px para los controles principales de campo.
- **Do** poner DNI, SKU, códigos y usuarios en JetBrains Mono, y los conteos en Manrope con cifras tabulares.
- **Do** confirmar cada lectura en la franja de última lectura y anunciarla a lectores de pantalla.
- **Do** acompañar todo gráfico con una tabla equivalente para lectores de pantalla.

### Don't:
- **Don't** usar el verde de acción para decorar, para estados de datos del panel ni para series de gráficos.
- **Don't** poner borde ni sombra a las tarjetas; la sombra es solo para la barra inferior, el botón de escaneo y el tour.
- **Don't** usar modales para confirmar o avisar, ni interrumpir el escaneo con ventanas emergentes.
- **Don't** usar degradados, brillos, vidrio, emojis, confeti ni mecánicas de juego.
- **Don't** usar ilustraciones agro, hojas ni tractores como decoración.
- **Don't** usar los verdes del logotipo (marca-bosque, marca-hoja) como colores de interfaz.
- **Don't** inventar métricas: la demo usa datos sintéticos y lo dice.
