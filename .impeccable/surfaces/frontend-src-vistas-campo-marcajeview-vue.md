---
version: 1
slug: "frontend-src-vistas-campo-marcajeview-vue"
primary_target: "frontend/src/vistas/campo/MarcajeView.vue"
related_targets: ["frontend/src/vistas/IngresoView.vue","frontend/src/vistas/admin"]
---

# Superficie: marcaje en campo (interfaz de tareo, APK y web móvil)

Modo: Operate. Define la identidad de PickLog; el panel admin y el ingreso heredan este mundo.

Audiencia y tarea: encargado de cuadrilla, de pie, a pleno sol, con guantes y una mano libre,
a veces sin señal. Escanea el fotocheck de un trabajador y luego las jabas que entrega; necesita
saber al instante si cada lectura sumó, se repitió o se rechazó, y cuántas lleva el trabajador.
Restricciones: contraste AAA para texto, objetivos táctiles de 48–56 px, sin modo oscuro por
defecto, sin popups que interrumpan el escaneo, todo funciona sin conexión. Sin emojis, sin
festejos ni gamificación (el autor descartó "app de juguete"), sin clichés agro.

Elegido por el autor en la ronda de dirección: «App de consumo cálida» (retador competitivo,
`digital-design-canon-warm-consumer-app-surface`), sobre «Jaba moldeada» (asignada),
«Etiqueta de exportación» (selección) y el estándar del rubro.

## Direction contract

THESIS: Una herramienta de campo que se siente amable sin ser un juguete: cada lectura responde
en una sola tarjeta y el único color fuerte de la pantalla es lo que se puede tocar. Rechaza el
ERP gris de formularios y el tablero verde de hojitas del rubro.

OWN-WORLD: Fondo arcilla clara cálida (no crema de libro), tarjetas blancas de esquinas suaves
(16–22 px) con borde tibio de 1 px y sin sombras flotantes; texto carbón cálido de contraste AAA;
un solo color de acción, el verde de marca profundo, reservado a botones y pestaña activa; los
estados (registrada, repetida, rechazada, en cola) son chips y franjas de tono propio, nunca el
color de acción. Sans humanista redondeada para la interfaz, monoespaciada para DNI, SKU y
códigos, números tabulares en todo conteo.

STORY: Todo en una sola ventana. El encargado ve el lugar de trabajo (lote, centro de costo,
labor) y cuántas lecturas esperan señal; escanea primero el fotocheck del trabajador y luego sus
jabas, cada una confirmada al instante (sumó, repetida o rechazada con su motivo); para pasar al
siguiente trabajador escanea otro fotocheck, sin cambiar de pantalla. Solo toca la pantalla para
digitar un código (DNI o jaba) o cambiar de tarea.

FIRST VIEWPORT: Arriba, el lugar (fundo · lote) en título y una franja de estado de conexión.
Sin trabajador: tarjeta de espera «Escanee el fotocheck del trabajador». Con trabajador: tarjeta
con nombre, DNI en mono, conteo de jabas a 76 px y progreso hacia la meta. Debajo, tarjeta de la
última lectura con su estado. Un único botón principal «Escanear» en verde a 58 px (sirve para
fotocheck y jabas), secundario «Ingresar código a mano». Barra inferior fija: Marcar · Horas ·
Parte · Resumen, pestaña activa en verde. Movimiento: confirmación de lectura en un paso de
120 ms con resorte corto al presionar; nada aparece con fundidos.

FORM: Elegida por el autor desde la ronda (retador competitivo, no posición en mi lista);
seed:21546a9a7787418e

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
