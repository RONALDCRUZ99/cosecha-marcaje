# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

(Una sola base web: panel de administración responsive y una interfaz de campo que se
empaqueta como APK Android con Capacitor. El APK es un contenedor de la web, no una app
nativa con lenguaje de diseño propio.)

## Users

- **Encargado de cuadrilla (campo).** Lleva un equipo —celular o PDA con escáner— y durante
  la jornada de cosecha escanea el fotocheck de cada trabajador de su cuadrilla y luego las
  etiquetas de las jabas que ese trabajador entrega. Trabaja de pie, al sol, con guantes o
  manos sucias, a veces sin señal, con prisa y con una sola mano libre. También registra
  horas y el parte diario (jabas estimadas por lote).
- **Administración (oficina / planillas).** Revisa el tablero del día, concilia el parte del
  encargado contra lo escaneado, arma la pre-planilla, la envía al ERP y configura la
  integración con las APIs de la empresa (mapeador de campos).

Quienes deben convencerse al ver la demo, en este orden de entrada al producto:
1. **Reclutadores y clientes del portafolio** (rcruzh.com) que evalúan el criterio y el
   oficio del autor.
2. **TI / sistemas** de agroindustrias: les importa la integración (mapeo configurable,
   contrato de la API, idempotencia, trabajo sin conexión).
3. **Gerencia de operaciones**: les importa que el conteo sea confiable y que la planilla
   salga sin digitar dos veces.

## Product Purpose

Que cada jaba cosechada llegue a la planilla sin volver a digitarla: el campo registra por
escaneo, la oficina concilia y arma una pre-planilla referencial, y el sistema la entrega al
ERP en el formato que ese ERP ya espera. Éxito: el conteo del campo, el parte del encargado
y lo enviado al ERP cuadran, y las diferencias saltan a la vista antes de pagar.

## Positioning

**Se adapta a las APIs que la empresa ya tiene, por configuración y no por código.** Un
mapeador visual (estilo vista de modelo de Power BI) une los campos de la API de planilla y
del ERP con los nuestros, valida que el tipo de dato coincida y avisa cuando una API cambia.
Las empresas de tareo que el autor conoce obligan a adaptarse a su sistema o a programar
cada integración.

## Operating Context

- Flujo de campo: inicio de labor (fundo → lote → centro de costo → actividad → labor) y
  escaneo continuo: QR del trabajador (DNI, código u otro identificador según la planilla)
  → SKU de cada jaba (la etiqueta va en ambos lados; cada SKU cuenta una vez) → siguiente
  trabajador.
- Lectores: cámara del celular, PDAs con escáner integrado de distintas marcas, escáneres
  USB/Bluetooth y digitación manual como respaldo.
- Sin conexión en el campo: los registros se encolan en el equipo y se sincronizan después
  sin duplicar.
- Oficina: tablero, conciliación con tolerancia, pre-planilla, "Enviar a reporte", envío al
  ERP con acuse y bitácora de auditoría.
- Idioma español (Perú), moneda soles (S/), fechas día/mes/año en pantalla.

## Capabilities and Constraints

- Solo labor de **cosecha** en la demo; otras labores se cuentan como escalabilidad, no se
  implementan.
- Sin motor de base de datos: el backend es un intermediario entre APIs (planilla → ERP).
- La pre-planilla es **referencial**: no aplica reglas legales de planilla y la interfaz lo
  dice.
- Dos usuarios demo con credenciales visibles (`CREDENCIALES-DEMO.md`): `admin.demo` (web) y
  `campo.demo` (APK).
- Backend completo (fases 2–5): API documentada en `/api/openapi.json`.
- **Clean room**: nombres neutros; ni empresas, ni ERPs propietarios, ni personas reales.
- **Por decidir:** tiempo máximo entre el
  QR del trabajador y sus jabas; reglas definitivas de anulación de jabas.

## Brand Commitments

- **Nombre: PickLog** (elegido por el autor, 2026-12-05). Bajada oficial: **"Registro de
  cosecha y datos"** (en español, decidido por el autor).
- **Logos** en `Logos/` (SVG): isotipo (jaba + barras ascendentes + check en flecha),
  logotipo horizontal, versiones para fondo oscuro, monocromo y favicon. Rediseño fiel del
  original pedido por el autor ("hazlo y mejóralo").
- **Colores de marca**: verde bosque `#1F4D37`; verde hoja `#4E9A31` sobre claro y
  `#6CB648` sobre oscuro. Nombre en Poppins SemiBold (solo en el logotipo).
- Pertenece a la suite **"Soluciones para agroindustrias"** del portafolio rcruzh.com; las
  demos 02–04 reutilizan sus datos maestros.
- Debe leerse como **producto**, no como ejercicio de portafolio.
- Restricciones de diseño fijadas por el autor (en `CLAUDE.md`, obligatorias): nada de
  estética genérica "hecha por IA" ni clichés agro (verde neón, tractores, tarjetas con
  sombra por dato); paleta mineral con color intenso solo para estados; contraste AAA y sin
  modo oscuro por defecto en campo; objetivos táctiles de 48–56 px; números tabulares;
  monoespaciada para códigos; tablas densas con divisores finos.

## Evidence on Hand

- Datos **sintéticos** reproducibles (semilla fija): 2 fundos, 6 lotes, 40 trabajadores de
  cosecha, 6 días de jabas, horas y partes.
- APIs externas simuladas de planilla y ERP con latencia, caídas y cambios de esquema.
- No existen clientes, testimonios, cifras de ahorro ni casos reales: **no inventarlos**.

## Product Principles

1. **El campo no espera a la red.** Cada lectura responde al instante y se guarda en el
   equipo; sincronizar es asunto del sistema, no del encargado.
2. **Nada se cuenta dos veces.** Reintentos, reenvíos y lecturas dobles nunca duplican una
   jaba ni un envío.
3. **Las diferencias se ven antes de pagar.** Conciliación, rechazos y advertencias son
   protagonistas, no notas al pie.
4. **Nos adaptamos a la empresa.** Campos, catálogos, filtros y conexiones se configuran; el
   código no conoce los nombres de campo de nadie.
5. **Honestidad.** Datos sintéticos rotulados como tales; montos referenciales rotulados
   como tales.

## Accessibility & Inclusion

- Campo: lectura a pleno sol (contraste AAA), uso con guantes y una mano (objetivos de
  48–56 px), feedback visual **y** sonoro por lectura (no depender solo del color).
- Encargados con distinta familiaridad digital: textos cortos y directos, sin jerga técnica
  en la interfaz de campo.
- Administración: WCAG 2.2 AA como mínimo.
