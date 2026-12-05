# PickLog — marcaje de cosecha por jabas y pre-planilla (demo configurable)

![PickLog](Logos/picklog-logotipo-horizontal.jpg)

> Demo 01 de la suite **Soluciones para agroindustrias** del portafolio [rcruzh.com](https://rcruzh.com).
> **Clean room**: se construye desde cero con datos de ejemplo. Ver `../INSTRUCCIONES.md`.

| | |
|---|---|
| Caso del portafolio que respalda | `cosecha-registro-campo` |
| Tipo | **Demo interactiva sin base de datos** (tipo mockup funcional): todo corre en el navegador |
| Alcance de labor | **Solo cosecha** (otras labores quedan fuera) |
| Stack propuesto | Vue 3 + Vite + TypeScript · estado local (localStorage) · exportación CSV/Excel/PDF · PWA · Vercel (sitio estático) · **Capacitor → APK Android** (compilado en GitHub Actions) |
| Datos | 100 % de ejemplo, editables desde la pantalla de configuración |

## Idea
Mostrar cómo funcionaría un sistema real de **marcaje de cosecha por jabas que alimenta la
planilla**, sin depender de un ERP ni de una base de datos: todo es **configurable** y las
"consultas a otros sistemas" están **simuladas** detrás de una interfaz (adaptador). En un
sistema real, ese adaptador se reemplaza por la conexión al ERP o a RR.HH., sin tocar el resto.

## Flujo de la demo
```
1 Configurar ─▶ 2 Consultar trabajadores activos ─▶ 3 Marcaje de jabas ─▶ 4 Horas trabajadas
      ─▶ 5 Parte diario + conciliación ─▶ [Enviar a reporte] ─▶ 6 Pre-planilla de cosecha
```

1. **Configuración** (todo editable, con valores de ejemplo):
   - Estructura: empresa → fundo → lote, centros de costo, campaña/cultivo.
   - **Tipos de planilla** (lista editable).
   - **Tipos de pago** para cosecha:
     - *Destajo*: S/ por jaba.
     - *Jornal*: S/ por hora.
     - *Mixto*: jornal + bono por jaba sobre una meta.
   - **Tarifa por jaba**, tarifa por hora, meta de jabas, peso promedio por jaba (para estimar kg).
   - Tolerancia de conciliación (p. ej. ±5 %).
2. **Trabajadores activos**: una "consulta" simulada a RR.HH. (con latencia y estados
   *activo / cesado / de vacaciones*). Solo los activos pueden ser marcados. Cada trabajador
   trae su tipo de planilla y su tipo de pago.
3. **Marcaje**: buscar o escanear el código del fotocheck (QR con la cámara o escrito),
   elegir lote y sumar jabas. Pensado para celular, con botones grandes.
4. **Horas trabajadas**: ingreso y salida (o total de horas) por trabajador y día.
5. **Parte diario** del encargado: personas y jabas estimadas por lote, con centro de costo.
   **Conciliación** automática contra el marcaje: *OK / Revisar* según la tolerancia.
6. **Enviar a reporte** → **pre-planilla de cosecha** por trabajador:
   jabas, horas, tipo de planilla, tipo de pago, monto bruto **referencial**. Más un resumen
   por fundo, lote y centro de costo, y exportación a CSV/Excel/PDF.

> La pre-planilla es un **cálculo referencial** para la demo: no aplica reglas legales de
> planilla (beneficios, descuentos, regímenes). Así se aclara en la pantalla.

## Alcance mínimo (MVP)
- [ ] Pantalla de configuración completa + botón "Restaurar datos de ejemplo".
- [ ] Adaptador `fuenteTrabajadores` (simulado) con interfaz lista para una fuente real.
- [ ] Marcaje de jabas por trabajador activo y lote (+ deshacer el último registro).
- [ ] Registro de horas trabajadas.
- [ ] Parte diario y conciliación con tolerancia configurable.
- [ ] Botón **Enviar a reporte** → pre-planilla + resúmenes + exportación.
- [ ] Recorrido guiado de 1 minuto ("tour") para quien entra desde el portafolio.
- [ ] Pruebas de los cálculos (destajo, jornal, mixto, conciliación) y CI.
- [ ] **APK nativo** con Capacitor, generado por GitHub Actions (sin Android Studio local) y
      publicado como *Release* del repo; escaneo QR con la cámara nativa.

## Fuera de alcance
- Otras labores además de cosecha (poda, raleo, etc.).
- Cálculo legal de planilla, boletas de pago y pagos reales.
- Base de datos y usuarios reales (se agregan solo si la demo crece).

## Preguntas abiertas (los valores quedan configurables, pero conviene confirmar los valores por defecto)
- ¿Qué tipos de planilla conviene mostrar como ejemplo?
- En el pago **mixto**, ¿el bono se paga por cada jaba sobre la meta o por tramos?
- ¿La meta de jabas es por trabajador y día, o por cuadrilla?

## Terminado cuando
- [ ] README con el problema, las decisiones, un diagrama y cómo correrlo en un comando.
- [ ] Pruebas en verde y CI en GitHub Actions.
- [ ] Demo pública en Vercel + APK descargable + video corto del flujo completo.
- [ ] Licencia MIT y repo público en GitHub.
- [ ] Enlaces (repo, demo, docs) en el caso `cosecha-registro-campo` del CMS.
