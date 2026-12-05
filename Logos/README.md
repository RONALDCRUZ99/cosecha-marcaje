# Marca PickLog

![Hoja de marca](picklog-hoja-de-marca.png)

## Archivos (SVG vectoriales, fondo transparente)

| Archivo | Uso |
|---|---|
| `picklog-logotipo.svg` | Logotipo horizontal sobre fondos claros (isotipo + "PickLog" + bajada). |
| `picklog-logotipo-oscuro.svg` | Logotipo horizontal sobre fondos oscuros o verde bosque. |
| `picklog-isotipo.svg` | Isotipo sobre fondos claros (desde 32 px). |
| `picklog-isotipo-oscuro.svg` | Isotipo sobre fondos oscuros. |
| `picklog-isotipo-mono.svg` | Isotipo de un solo color (`currentColor`): insertado en línea, toma el color del texto. |
| `picklog-favicon.svg` | Versión simplificada para 16–32 px (sin barras ni ranura, check más grueso). Copiada en `frontend/public/favicon.svg`. |
| `original/` | Los JPG originales, como referencia. |
| `fuente/generar.mjs` | Generador de todos los SVG (instrucciones dentro del archivo). |

Bajada oficial: **"Registro de cosecha y datos"**.

## Colores

| Nombre | Hex | Uso | Contraste |
|---|---|---|---|
| Verde bosque | `#1F4D37` | Jaba, nombre | 9.2:1 sobre papel `#F8F9FA` |
| Verde hoja | `#4E9A31` | Barras y check sobre fondos claros | 3.3:1 sobre papel (mínimo para gráficos: 3:1) |
| Verde hoja claro | `#6CB648` | Barras y check sobre fondos oscuros | 7.2:1 sobre carbón `#11181C` |
| Claro | `#EEF3EF` | Jaba y nombre sobre fondos oscuros | — |
| Pizarra | `#56616A` / `#A9B4BC` | Bajada en claro / oscuro | — |

## Qué se mejoró respecto del original
- **Vectorial y transparente**: sirve para favicon, ícono del APK, documentos y fondos oscuros.
- **Geometría en grilla de 64**: barras escalonadas parejas (3 en vez de 4 para que se lean
  en tamaños chicos), flecha hacia la esquina, márgenes iguales entre piezas que se cruzan.
- **Contraste**: el verde hoja original (`#6CB648`) da 2.4:1 sobre fondo claro; se usa
  `#4E9A31` en claro y el original se reserva para fondos oscuros.
- **Versiones** oscuro, monocromo y favicon simplificado.
- **Bajada en español** y separada de la "g" del nombre.
- Tipografía del nombre: Poppins SemiBold (licencia OFL), convertida a trazos.
