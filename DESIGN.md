---
name: PickLog
description: Registro de cosecha y datos. Herramienta de campo amable sobre arcilla clara, con un solo color fuerte para lo que se toca.
colors:
  fondo: "#f2e8dc"
  fondo-hundido: "#e8dccb"
  superficie: "#ffffff"
  borde: "#ddcfbc"
  borde-campo: "#8a7d6b"
  texto: "#231f1a"
  texto-2: "#50473e"
  texto-inverso: "#ffffff"
  accion: "#1f5c34"
  accion-presion: "#17482a"
  accion-suave: "#e2ece3"
  marca-bosque: "#1f4d37"
  marca-hoja: "#4e9a31"
  ok: "#2f4a0c"
  ok-fondo: "#e8f0d2"
  repetida: "#5c4300"
  repetida-fondo: "#faefcf"
  rechazo: "#7a2616"
  rechazo-fondo: "#f6dfd8"
  cola: "#4a4239"
  cola-fondo: "#e8dccb"
  dato: "#1d679e"
typography:
  conteo:
    fontFamily: "Nunito Sans, Segoe UI, system-ui, sans-serif"
    fontSize: "4.75rem"
    fontWeight: 800
    lineHeight: 1
    letterSpacing: "-0.02em"
    fontFeature: "tnum"
  headline:
    fontFamily: "Nunito Sans, Segoe UI, system-ui, sans-serif"
    fontSize: "1.75rem"
    fontWeight: 800
    lineHeight: 1.15
  title:
    fontFamily: "Nunito Sans, Segoe UI, system-ui, sans-serif"
    fontSize: "1.375rem"
    fontWeight: 800
    lineHeight: 1.15
  title-s:
    fontFamily: "Nunito Sans, Segoe UI, system-ui, sans-serif"
    fontSize: "1.0625rem"
    fontWeight: 800
    lineHeight: 1.15
  body:
    fontFamily: "Nunito Sans, Segoe UI, system-ui, sans-serif"
    fontSize: "1.0625rem"
    fontWeight: 400
    lineHeight: 1.45
    fontFeature: "tnum"
  body-s:
    fontFamily: "Nunito Sans, Segoe UI, system-ui, sans-serif"
    fontSize: "0.9375rem"
    fontWeight: 400
    lineHeight: 1.45
  label:
    fontFamily: "Nunito Sans, Segoe UI, system-ui, sans-serif"
    fontSize: "0.8125rem"
    fontWeight: 800
    lineHeight: 1.45
  mono:
    fontFamily: "JetBrains Mono, ui-monospace, Cascadia Mono, monospace"
    fontSize: "0.8125rem"
    fontWeight: 400
    letterSpacing: "0"
    fontFeature: "tnum"
rounded:
  s: "10px"
  m: "16px"
  l: "22px"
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
    rounded: "{rounded.pildora}"
    padding: "0 20px"
    height: "48px"
  boton-principal-hover:
    backgroundColor: "{colors.accion-presion}"
  boton-campo:
    backgroundColor: "{colors.accion}"
    textColor: "{colors.texto-inverso}"
    rounded: "{rounded.pildora}"
    height: "58px"
    width: "100%"
  boton-secundario:
    backgroundColor: "{colors.superficie}"
    textColor: "{colors.texto}"
    rounded: "{rounded.pildora}"
    padding: "0 20px"
    height: "48px"
  boton-texto:
    backgroundColor: "transparent"
    textColor: "{colors.accion}"
    rounded: "{rounded.pildora}"
    padding: "0 12px"
    height: "48px"
  boton-texto-hover:
    backgroundColor: "{colors.accion-suave}"
  boton-desactivado:
    backgroundColor: "{colors.fondo-hundido}"
    textColor: "{colors.texto-2}"
  tarjeta:
    backgroundColor: "{colors.superficie}"
    textColor: "{colors.texto}"
    rounded: "{rounded.l}"
    padding: "20px"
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
    rounded: "{rounded.pildora}"
    padding: "6px"
    height: "68px"
  pestana:
    backgroundColor: "transparent"
    textColor: "{colors.texto-2}"
    typography: "{typography.label}"
    rounded: "{rounded.pildora}"
  pestana-activa:
    backgroundColor: "{colors.accion}"
    textColor: "{colors.texto-inverso}"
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
  franja-cifras:
    backgroundColor: "{colors.superficie}"
    textColor: "{colors.texto}"
    rounded: "{rounded.l}"
    padding: "16px 20px"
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
    rounded: "4px"
  tooltip-grafico:
    backgroundColor: "{colors.texto}"
    textColor: "{colors.texto-inverso}"
    typography: "{typography.label}"
    rounded: "{rounded.s}"
    padding: "8px 12px"
---

# Design System: PickLog

## Overview

**Creative North Star: "La herramienta amable"**

PickLog es una herramienta de campo que se siente amable sin ser un juguete. El encargado de cuadrilla la usa de pie, a pleno sol, con guantes y una sola mano libre; cada lectura responde en una sola tarjeta y el único color fuerte de la pantalla es lo que se puede tocar. El mundo nace de la app de consumo cálida, traducida al trabajo: fondo de arcilla clara, tarjetas blancas de esquinas suaves con borde tibio de 1 px, texto carbón cálido con contraste AAA y un verde de marca profundo y sólido reservado a la acción.

La densidad es baja y vertical: una columna de tarjetas separadas por 12 px, objetivos táctiles de 48 a 58 px y una barra inferior flotante en forma de píldora. Los estados de lectura (registrada, repetida, rechazada, en el equipo) tienen cada uno su propio tono y se expresan como tinte (fondo claro, texto oscuro del mismo tono), nunca con el verde de acción. Los números de conteo usan cifras tabulares; los identificadores (DNI, SKU, centro de costo, usuario) van en monoespaciada.

Rechaza dos cosas confirmadas por el autor: el ERP gris de formularios y el tablero verde de hojitas del rubro agro. Tampoco hay emojis, festejos ni gamificación: confirmar una jaba es un hecho, no un premio.

**Key Characteristics:**
- Arcilla clara de fondo, tarjetas blancas planas con borde tibio, sin sombras en el contenido.
- Un solo color fuerte (verde acción sólido) y solo en lo que se toca: botón principal y pestaña activa.
- Estados con tono propio, siempre como tinte, con ícono y palabra (nunca solo color).
- Sans humanista redondeada de peso alto para la interfaz; mono para códigos; cifras tabulares en todo conteo.
- Contraste de texto AAA (7:1) en la interfaz de campo, medido.
- Movimiento corto y físico: un paso de 120 ms con resorte; nada aparece por fundido.
- En el panel, datos densos en filas con divisores y gráficos de una sola serie en azul de datos; avisos y confirmaciones dentro de la página, sin modales.

## Colors

Neutros cálidos de arcilla y carbón, un verde profundo para la acción y cuatro tonos de estado de baja saturación que solo viven como tinte.

### Primary
- **Verde de acción** (accion): fondo del botón principal, de la pestaña activa, del contorno de foco, del cursor de texto y de los enlaces. Sobre él, texto blanco a 7.96:1.
- **Verde de acción presionado** (accion-presion): hover del botón principal.
- **Verde de acción suave** (accion-suave): solo hover de botones de texto, pozo del ícono en tarjetas de acceso tocables y color de selección de texto. No es un fondo de estado.

### Secondary
- **Verde bosque de marca** (marca-bosque) y **Verde hoja de marca** (marca-hoja): pertenecen al logotipo y al isotipo (jaba y nombre; barras y check). Viven en los SVG de `Logos/` y en la pantalla de arranque; la interfaz no los usa como colores de componente.

### Tertiary (estados)
- **Registrada** (ok sobre ok-fondo, 8.47:1): verde oliva, distinto del verde de acción. Lectura que sumó o trabajador listo.
- **Repetida** (repetida sobre repetida-fondo, 8.11:1): ámbar oscuro. La jaba ya estaba contada; no suma.
- **Rechazada** (rechazo sobre rechazo-fondo, 7.78:1): terracota. Lectura inválida con su motivo; también errores de formulario y borde de campo inválido.
- **En el equipo** (cola sobre cola-fondo, 7.29:1): pardo neutro. Lecturas guardadas que esperan señal; también la franja de conexión y el aviso informativo del panel.

### Datos
- **Azul pizarra de datos** (dato, 6.02:1 sobre blanco): el único color de los gráficos de una serie del panel. Está validado con el método de dataviz (croma ≥ 0.1, dentro de la banda de luminosidad, ≥ 3:1 sobre blanco). No es un estado ni una acción.

### Neutral
- **Arcilla clara** (fondo): fondo de toda pantalla, también `theme-color` y fondo de la pantalla de arranque.
- **Arcilla hundida** (fondo-hundido): pistas de progreso, pozos de ícono, iniciales, riel lateral del panel y botón desactivado.
- **Blanco tarjeta** (superficie): tarjetas, barra inferior, campos de texto, botón secundario.
- **Borde tibio** (borde): borde de 1 px de tarjetas y divisores de lista. Decorativo.
- **Borde de campo** (borde-campo): límite de inputs y del botón secundario (4.02:1 sobre blanco, 3.32:1 sobre arcilla).
- **Carbón cálido** (texto): texto principal (13.53:1 sobre arcilla).
- **Carbón medio** (texto-2): texto secundario, pestañas inactivas, relleno de la barra de avance (7.51:1 sobre arcilla, 9.08:1 sobre blanco).
- **Blanco inverso** (texto-inverso): texto sobre verde de acción.

### Named Rules
**La Regla de Una Sola Voz.** El verde de acción solo pinta lo que se toca: el botón principal y la pestaña activa. Una barra de progreso, un conteo o un estado "registrada" nunca usan `accion`; el avance usa carbón medio y lo registrado usa su oliva propio.

**La Regla del Tinte.** Un estado siempre es tono oscuro sobre su propio fondo claro, más ícono y palabra. Nunca un fondo saturado con texto blanco, nunca solo color.

**La Regla de la Serie Única.** Un gráfico muestra una sola serie, en azul de datos y sin leyenda (el título la nombra). Lo destacado se marca con contorno carbón de 2 px y etiqueta propia, nunca con un segundo color ni con el verde de acción.

**La Regla del 7:1.** Todo texto de la interfaz de campo mide al menos 7:1 contra su fondo; los límites de inputs, al menos 3:1. Un color nuevo entra con su contraste medido, no estimado.

## Typography

**Display Font:** Nunito Sans (con Segoe UI, system-ui, sans-serif), variable 400–900, alojada en el proyecto.
**Body Font:** Nunito Sans.
**Label/Mono Font:** JetBrains Mono (con ui-monospace, Cascadia Mono, monospace), variable 400–800.

**Character:** Una sans humanista de terminales suaves, usada pesada (700–800) para que se lea al sol y se sienta cercana; la monoespaciada aparece solo donde un carácter equivocado cuesta dinero: DNI, SKU, códigos y usuarios.

### Hierarchy
- **Conteo** (800, 76 px, 1, -0.02em): el número de jabas del trabajador. Una sola vez por pantalla.
- **Headline** (800, 28 px, 1.15): título de página fuera de campo (Ingresar, Más secciones).
- **Title** (800, 22 px, 1.15): el lugar en campo (fundo · lote) y la palabra de la última lectura (Sumó, Repetida, Rechazada).
- **Title S** (800, 17 px, 1.15): títulos de tarjeta y de sección (nombre del trabajador, Lecturas recientes).
- **Body** (400, 17 px, 1.45): texto base. Las acciones y textos de apoyo importantes suben a 700.
- **Body S** (400–700, 15 px): subtítulos, etiquetas de formulario, franja de conexión.
- **Label** (800, 13 px): chips de estado, pestañas de la barra inferior, horas y detalles.
- **Mono** (400, 13 px dentro de texto de 15 px): identificadores; en el campo manual sube a 17 px y mayúsculas.

### Named Rules
**La Regla del Peso Alto.** Lo que se lee de pie va en 700 u 800. El 400 queda para texto corrido de apoyo.

**La Regla de la Cifra Tabular.** Todo número que cambia o se compara usa cifras tabulares (activadas en el `body`) y en las tablas se alinea a la derecha. Los identificadores van en mono; los conteos, no. Los porcentajes llevan siempre un decimal y signo cuando son variación («+1.0 %», «-5.8 %»), para que la columna quede alineada.

## Layout

Columna única centrada: 34 rem como máximo en campo, 26 rem en ingreso, con 16 px de margen lateral. Las tarjetas se apilan con 12 px de separación; las secciones se separan con 24 px. Espaciado en base 4 (4, 8, 12, 16, 20, 24, 32, 40 px).

En campo, el botón «Escanear» queda fijo (sticky) justo encima de la barra inferior, sobre un relleno de arcilla, para estar siempre al alcance del pulgar. La barra inferior es una píldora flotante de 68 px, a 12 px de los bordes y respetando el área segura; el contenido reserva 96 px abajo para no quedar tapado.

El panel de administración cambia de forma a 960 px: debajo, cabecera con logotipo y barra inferior de cinco pestañas (cuatro principales y «Más»); desde 960 px, riel lateral fijo de 288 px sobre arcilla hundida y contenido con 32 px de margen. El ingreso centra la columna verticalmente desde 900 px.

Las páginas del panel son una pila de hasta 72 rem con 20 px entre piezas. Arriba va la cabecera: título de 28 px a la izquierda y acciones a la derecha, que bajan de línea si no caben. Debajo, la fila de filtros, siempre encima de lo que acota. Después vienen los bloques blancos con su tabla o gráfico. El panel es denso pero ordenado: los datos van en filas con divisores, no en una tarjeta por dato. Bajo 640 px, las tablas apilables convierten cada fila en un bloque de dos columnas con etiqueta, y las listas largas cambian a una lista compacta de tres líneas. Nada queda cortado a la derecha.

En pantallas bajas (alto de 700 px o menos, como 360×640), la interfaz de campo se compacta para que la tarjeta de última lectura entre completa sobre el «Escanear» fijo. La separación entre tarjetas baja a 8 px y los rellenos de tarjeta a 12×16 px. El lugar baja a 17 px y la franja de conexión a 13 px. El conteo baja a 52 px y la palabra de la lectura a 20 px. La línea guía del trabajador se oculta. Los controles táctiles y los botones conservan su tamaño.

**La Regla de la Confirmación Visible.** En cualquier alto de pantalla, la confirmación de la última lectura se ve entera sin desplazar y sin quedar tapada por el botón fijo. Si no entra, se compacta el contenido, nunca los controles.

## Elevation & Depth

Plano por defecto. La profundidad se da con tonos (arcilla, arcilla hundida, blanco) y con el borde tibio de 1 px, no con sombras. La única sombra pertenece a lo que realmente flota fijo sobre el contenido al desplazarse: la barra inferior y la tarjeta del recorrido guiado.

### Shadow Vocabulary
- **Flotante** (`box-shadow: 0 1px 2px rgb(35 31 26 / 0.06), 0 4px 12px rgb(35 31 26 / 0.05)`): solo la barra inferior fija de campo y de administración, y la tarjeta fija del recorrido guiado.

### Named Rules
**La Regla de lo que Flota.** Una tarjeta nunca lleva sombra. Si algo no se queda fijo sobre contenido que se desplaza, no se eleva.

## Shapes

Esquinas suaves y generosas. Las tarjetas, los bloques y la franja de cifras usan 22 px; los avisos y los selectores, 16 px; el tooltip del gráfico, 10 px; la punta de las barras, 4 px solo arriba; los campos de texto, tarjetas de acceso, ítems del riel y pozos de ícono en campo usan 16 px; todo lo que es control o etiqueta (botones, chips, franja de conexión, barra inferior, pestañas, barra de avance) es píldora. Los bordes son de 1 px: tibio en tarjetas, más oscuro en inputs. La tarjeta de última lectura toma como borde el color de su estado.

## Components

### Buttons
Tocables, llenos y redondos; la presión se siente.
- **Shape:** píldora (999 px).
- **Principal:** verde de acción sólido, texto blanco 700, alto mínimo 48 px, 20 px de relleno lateral, ícono de 22 px a la izquierda con 8 px de separación.
- **Campo:** la variante de campo mide 58 px, texto 17 px a 800 y suele ir a todo el ancho. Es el tamaño de «Escanear», «Ingresar código a mano» e «Ingresar».
- **Hover / Active:** el principal oscurece a verde presionado; al presionar, cualquier botón escala a 0.97 en un paso de 120 ms con resorte. Foco: contorno de 3 px en verde de acción, separado 3 px.
- **Secundario:** blanco con borde de campo de 1 px y texto carbón; en hover el borde pasa a carbón medio.
- **Texto:** transparente con texto en verde de acción; hover con fondo verde suave. Para acciones menores (Cancelar).
- **Desactivado:** arcilla hundida con texto carbón medio. **Cargando:** giro de 18 px en el color del texto, reemplaza al ícono.

### Chips (estados)
- **Style:** píldora con tinte del estado, texto del tono oscuro en 800 a 13 px, ícono lineal de 16 px a la izquierda (check, copia, círculo tachado, nube con flecha).
- **State:** Registrada, Repetida, Rechazada, En el equipo. El texto puede cambiar (por ejemplo «Trabajador») pero el tono sigue al estado.

### Cards / Containers
- **Corner Style:** 22 px.
- **Background:** blanco sobre arcilla.
- **Shadow Strategy:** ninguna (ver Elevation & Depth).
- **Border:** 1 px borde tibio.
- **Internal Padding:** 20 px (24 px en el formulario de ingreso; 32 px vertical en la tarjeta de espera).
- **Listas en tarjeta:** filas de al menos 56–60 px con divisores de 1 px en borde tibio y 16 px de relleno lateral.

### Inputs / Fields
- **Style:** blanco, borde de campo de 1 px, 16 px de radio, 56 px de alto, texto 17 px; etiqueta encima en 15 px a 700.
- **Focus:** contorno de 3 px en verde de acción; en el ingreso el borde también pasa a verde.
- **Error:** borde terracota y mensaje terracota de 15 px a 700 debajo, anunciado como alerta. Los códigos se escriben en mono y mayúsculas.

### Navigation
- **Barra inferior (campo y panel en móvil):** píldora blanca flotante de 68 px con borde tibio y la sombra flotante; pestañas con ícono de 24 px sobre etiqueta de 13 px a 800 en carbón medio. El panel en móvil tiene cinco pestañas: Tablero · Cuadre · Planilla · Envíos · Más. Usa ícono de 22 px y etiqueta corta de 12 px, que es el piso de tamaño de texto del sistema. Cada pestaña lleva el nombre completo de la sección en `aria-label`. Las secciones restantes viven en «Más», como lista en tarjeta. La activa se llena de verde de acción con texto blanco.
- **Riel lateral (panel desde 960 px):** arcilla hundida con borde derecho tibio; ítems de 44 px, radio 16 px, texto 15 px a 700 en carbón cálido (12.1:1 sobre arcilla hundida); en hover, fondo arcilla clara. El activo es una placa blanca con anillo de 1 px tibio y texto en verde de acción. Pie con acceso a la interfaz de campo y tarjeta de usuario.

### Tarjeta de lectura (firma)
La última lectura ocupa una tarjeta entera teñida con el tono de su estado y borde de 1 px del mismo tono: ícono de 32 px, la palabra del resultado en 22 px a 800, el código (mono) en carbón y el detalle con la hora. Entra con un paso de 120 ms (sube 6 px y escala desde 0.98, con resorte), sin fundido.

### Tarjeta de trabajador (firma)
Iniciales en un pozo de 48 px, nombre, DNI en mono y tipo de pago; debajo, el conteo a 76 px con su unidad, una barra de avance de 10 px en píldora (pista arcilla hundida, relleno carbón medio, 240 ms con salida suave) y el texto de meta. Sin trabajador, la tarjeta de espera muestra un pozo de 64 px con el ícono de fotocheck y la instrucción.

### Franja de conexión
Píldora en tono «en el equipo» con ícono de nube (o nube tachada sin señal) y la cantidad de lecturas por enviar en negrita. Es un estado, nunca una alerta emergente.

### Filtros y selectores (panel)
Cada control tiene su etiqueta encima, en 13 px a 800 y carbón medio. El campo mide 48 px, es blanco con borde de campo y radio de 16 px, con texto de 15 px a 700. El `select` dibuja su flecha con el mismo chevron de trazo Lucide (2.25) en carbón medio, nunca la del navegador. Los filtros se ordenan en una fila que baja de línea, alineada abajo.

### Bloque (panel)
Contenedor blanco de 22 px de radio con borde tibio, que recorta su contenido. Tiene una cabecera con título de 17 px a 800 y, alineada a la línea base, una nota de 13 px en carbón medio. Agrupa una tabla, una lista o un gráfico.

### Franja de cifras (panel)
Una sola fila blanca de cifras clave, no tarjetas sueltas. Cada cifra lleva su nombre (13 px a 800, carbón medio), el valor (22 px a 800) y una nota opcional. Las celdas se separan con divisores de 1 px dibujados con box-shadow, que el contenedor recorta en el borde, así la grilla funciona con cualquier cantidad de columnas. Con tres cifras, las tres van siempre en una fila.

### Tablas (panel)
Texto de 15 px y encabezados de 13 px a 800 en carbón medio. Las filas se separan con divisores de 1 px en borde tibio y el hover toma el fondo arcilla. Las cifras se alinean a la derecha con números tabulares. El total va en el pie, con línea superior de borde de campo y peso 800. Bajo 640 px, una tabla apilable oculta su encabezado: el dato principal ocupa todo el ancho arriba y el resto se reparte en dos columnas iguales (`minmax(0, 1fr)`), cada una con su etiqueta encima.

### Lista compacta (panel en celular)
Reemplaza a la tabla en listas largas (trabajadores, pre-planilla, bitácora) bajo 640 px. Cada fila tiene tres líneas: título a 800 con su cifra a la derecha y detalle de 13 px en carbón medio, separadas por divisores de 1 px. Se muestra la tabla o la lista, nunca las dos.

### Avisos (panel)
Avisos de texto dentro de la página, nunca modales. Llevan siempre ícono de 20 px y texto de 15 px a 700, sobre el tinte del estado correspondiente con borde de 1 px del mismo tono y radio de 16 px. Hay cuatro variantes: info (pardo), error (terracota), ok (oliva) y alerta (ámbar).

### Gráfico de barras (firma del panel)
Muestra una sola serie en azul de datos, sin leyenda. Las barras son finas, ancladas a una línea base de 1 px en borde de campo, con punta redondeada de 4 px solo arriba y al menos 2 px de aire entre ellas. La geometría se calcula con el ancho real en píxeles para que la punta quede redonda en cualquier ancho. Solo el máximo y lo destacado llevan el valor encima; lo destacado suma contorno carbón de 2 px y su etiqueta de eje en carbón a 800. Al pasar el cursor o con foco de teclado, las demás barras bajan al 45 % de opacidad y aparece un tooltip carbón (radio 10 px) con el valor y el detalle. Debajo hay una tabla equivalente, oculta a la vista, para lectores de pantalla.

### Confirmación en la fila
Una acción destructiva (anular un envío) se confirma en la misma fila, sin modal. Muestra una pregunta en terracota de 15 px a 700 que dice qué pasará, un botón secundario con el verbo («Sí, anular») y un botón de texto «Cancelar».

### Pantallas de campo (Fase 9)
Heredan el mundo del marcaje. Las piezas compartidas viven en `estilos/campo.css`: cabecera de pantalla, tarjeta de 22 px, aviso con tinte e ícono, y control de 56 px con etiqueta visible encima.
- **Franja de pasos (inicio de labor).** Cinco celdas sobre `fondo-hundido`, en etiquetas de 12 px y carbón también en los pasos inactivos (7:1 al sol). El paso actual es una placa blanca con anillo de 1 px. Se tocan para volver a un paso, y se responde una pregunta por pantalla con opciones de 56 px. Un paso con una sola opción se elige solo.
- **Lector de cámara.** Visor 4:3 dentro de la misma pantalla, sin modal. El marco de apuntado es solo un contorno blanco, sin oscurecer la imagen. Los errores de permiso aparecen en el visor con tinte rechazo y la salida al escáner o al ingreso manual. Si el equipo no tiene cámara no se muestra el botón: manda el escáner del equipo.
- **Deshacer.** Botón de texto que nombra la jaba («Deshacer J-600304», con el SKU en mono). Solo aparece si esa jaba es del trabajador en pantalla.
- **Aviso de cada lectura.** Cada resultado suena y vibra con su propio patrón, no solo con otro tono: sumó, trabajador, repetida y rechazada.
- **Estado de envío.** `PlEstado`: «En el equipo» con tinte cola, «Enviado» con tinte ok y «Rechazado» con tinte rechazo. «Sin horas» es también un estado (cola, con reloj), nunca texto suelto.
- **Interruptores (lector del equipo).** Pista de 52 × 32 px en `fondo-hundido` con anillo `borde-campo`. Encendidos, se llenan del verde de acción. Van en filas de 56 px con título y explicación.
- **Hojas de impresión.** Fotochecks CR80 de 86 × 54 mm fijos y etiquetas de jaba de al menos 42 mm de ancho con un QR de 30 mm (corrección M), en lados A y B. Llevan borde de corte punteado y el rótulo «Demostración · datos sintéticos». Al imprimir se ocultan las herramientas.

### Mapeador de campos (firma de Integración)
Vista de modelo al estilo Power BI, hecha con Vue Flow, sobre el fondo arcilla del bloque.
- **Nodo de esquema.** Tarjeta blanca de 300 px con borde `borde-campo` y radio 16 px. La cabecera va en `fondo-hundido` y es el asa para arrastrar el nodo. Hay una fila de 44 px por campo: el nombre en mono de 13 px y el tipo en palabras («fecha DD/MM/AAAA», «lista de texto»), con un conector de 12 px en el borde. Las listas de registros son una cabecera de grupo, con sus campos con sangría.
- **Marcas de cambio de esquema en el lado de la API.** «Nuevo» va con tinte cola, «Ya no existe» tachado con tinte rechazo (la fila se dibuja para que se vea la línea rota) y «Antes texto» con tinte repetida.
- **Líneas.** Llevan el color de su estado: `ok`, `repetida` («falta convertir») o `rechazo` («no calza»). El trazo es de 2 px si la relación es compatible y de 3 px si no lo es, y +1,5 px cuando está elegida. Toda línea que no es compatible lleva una etiqueta-chip con el tinte de su estado, así que el semáforo nunca depende solo del tono. Las conversiones se abrevian en la etiqueta («fecha → ISO», «a horas», «3 equiv.», a 12 px); el texto completo está en la Lista y en el editor. Las sugerencias son punteadas en `texto-2`, con el chip «sugerida».
- **Orden sin cruces.** El lado propio (PickLog) conserva su orden. El lado de la API se ordena según la pareja de cada campo, y los no unidos van al final.
- **Editor de la relación.** Panel de 22 rem a la derecha desde 1100 px; por debajo de ese ancho, va bajo el lienzo o la lista. Al abrirlo, el foco pasa al título (mono, con foco visible) y se lleva a la vista. Los parámetros llevan etiqueta visible y los selectores el mismo chevron de trazo Lucide.
- **Lienzo / Lista.** Un segmentado en píldora con `aria-pressed` alterna entre ambas. La Lista es la ruta accesible y la vista por defecto en celular.
- **Franja de semáforo.** Cuatro cifras (compatibles, requieren conversión, no calzan, sin relación) con divisores de 1 px.
- **Tablas anchas que se deslizan** (vista previa). Llevan la pista visible «Desliza la tabla a la derecha…» y celdas de una línea.
- `PlEstado` acepta un ícono propio cuando el estado no es el de una lectura: en el mapeo, convertir usa ArrowRightLeft y «sin relación» usa Minus.

## Do's and Don'ts

### Do:
- **Do** reservar el verde de acción (accion) para el botón principal, la pestaña activa, el foco y los enlaces.
- **Do** expresar todo estado como tinte de su tono propio, con ícono y palabra.
- **Do** medir el contraste de cada texto nuevo de campo contra su fondo real: 7:1 como mínimo; 3:1 para límites de inputs.
- **Do** usar 48 px como mínimo táctil y 56–58 px para los controles principales de campo.
- **Do** poner DNI, SKU, códigos y usuarios en JetBrains Mono, y los conteos en Nunito Sans con cifras tabulares.
- **Do** separar tarjetas con 12 px y usar el borde tibio de 1 px en lugar de sombra.
- **Do** confirmar cada lectura en el mismo lugar (la tarjeta de última lectura) y anunciarla a lectores de pantalla.
- **Do** compactar el contenido de campo cuando el alto es de 700 px o menos, para que la última lectura se vea entera sobre el «Escanear» fijo.
- **Do** mostrar los datos del panel en filas con divisores de 1 px (tablas, franja de cifras, listas compactas), no en una tarjeta por dato.
- **Do** escribir los porcentajes siempre con un decimal.
- **Do** confirmar las acciones destructivas en la misma fila, diciendo qué pasará.
- **Do** acompañar todo gráfico con una tabla equivalente para lectores de pantalla.

### Don't:
- **Don't** usar el verde de acción para estados, progreso, datos o decoración.
- **Don't** usar un segundo color ni una leyenda para destacar dentro de un gráfico; se destaca con contorno carbón y etiqueta.
- **Don't** usar modales para confirmar o avisar; el aviso y la confirmación viven en la página.
- **Don't** poner sombra en tarjetas ni en nada que no flote sobre contenido desplazable.
- **Don't** usar emojis, confeti, festejos ni mecánicas de juego.
- **Don't** interrumpir el escaneo con ventanas emergentes; los avisos viven en la tarjeta de lectura o en la franja de conexión.
- **Don't** hacer aparecer elementos con fundidos; el movimiento es un paso corto con resorte, y con movimiento reducido se anula.
- **Don't** usar hojas, plantas u otros clichés agro como decoración, ni el gris de formulario de ERP.
- **Don't** usar los verdes de marca (marca-bosque, marca-hoja) como colores de interfaz; viven en el logotipo.
