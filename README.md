# Cosecha — marcaje de cosecheros, parte diario y conciliación

> Demo 01 de la suite **Soluciones para agroindustrias** del portafolio [rcruzh.com](https://rcruzh.com).
> **Clean room**: se construye desde cero con datos de ejemplo. Ver `../INSTRUCCIONES.md`.

| | |
|---|---|
| Caso del portafolio que respalda | `cosecha-registro-campo` |
| Ola / dificultad | Ola 1 · Medio |
| Depende de | — (es la base de datos maestros de toda la suite) |
| Stack propuesto | FastAPI · PostgreSQL (Neon) · SQLAlchemy + Alembic · Vue 3 + Vite · PWA offline (IndexedDB) · Vercel |
| Datos | 100 % sintéticos: empresas, fundos, lotes, cosecheros y marcajes generados por el repo |

## El problema (como ocurre en campo)
En cosecha hay **dos fuentes** que deberían contar lo mismo y casi nunca coinciden:

1. **Marcaje por cosechero**: cada cosechero entrega sus jabas y un apuntador las registra
   (código/QR del fotocheck → lote → jabas). Es el detalle fino.
2. **Parte diario del encargado de fundo**: al cierre, el encargado reporta por lote cuántas
   personas trabajaron y cuánto se cosechó (estimado), con su centro de costo. Es el resumen.

La gerencia necesita saber cuántas personas trabajaron y cuántos kilos se cosecharon por
lote, fundo, empresa y centro de costo, y **que ambas fuentes calcen**. Los kilos para
exportación se determinan después, en recepción/packing (fuera de este proyecto → demo 02).

## Modelo de datos (borrador)
```
empresa 1─* fundo 1─* lote            centro_costo (*─1 empresa)
cosechero (código de fotocheck, cuadrilla)      campaña (cultivo, fechas)
marcaje        : fecha, lote, cosechero, jabas, kg_estimado, apuntador, dispositivo, uuid_cliente
parte_diario   : fecha, lote, centro_costo, encargado, personas, jabas/kg_estimado, observación
conciliacion   : (vista) fecha × lote → personas y kg del parte vs. marcaje, diferencia, estado
```
`kg_estimado = jabas × peso promedio de jaba` (por cultivo/campaña, configurable).

## Alcance mínimo (MVP)
- [ ] Maestros: empresa → fundo → lote, centros de costo, cosecheros, campaña (con generador de datos).
- [ ] **Marcaje** en el celular (PWA): escanear o escribir el código del cosechero, elegir lote,
      registrar jabas. **Funciona sin internet** y sincroniza al volver la señal, sin duplicar
      (idempotencia con `uuid_cliente`).
- [ ] **Parte diario** del encargado: formulario por lote con personas, cantidad y centro de costo.
- [ ] **Conciliación** por fecha y lote: personas (distintas en marcaje vs. parte) y kg; diferencia
      en % y estado *OK / Revisar* según una tolerancia configurable.
- [ ] **Resumen** por empresa, fundo, lote y centro de costo (personas, jabas, kg) + exportación CSV/Excel.
- [ ] Roles: administrador, encargado de fundo, apuntador. Usuarios demo para probarlo.
- [ ] API documentada (OpenAPI), pruebas automáticas y CI.

## Fuera de alcance (por ahora)
- Kilos exportables, descarte, recepción y packing (demo 02 · Recepción con QR).
- Planilla, pagos o destajo de cosecheros.
- Cualquier dato, nombre o regla real de una empresa.

## Preguntas abiertas (confirmar con Ronaldo antes de programar)
- Unidad de marcaje: ¿jabas, baldes o kg directo? ¿Varía por cultivo?
- ¿El peso promedio por jaba es fijo por campaña o se recalcula con lo que llega a recepción?
- ¿El parte diario es uno por lote o uno por cuadrilla dentro del lote?
- ¿Qué tolerancia de diferencia se consideraba aceptable?
- ¿El centro de costo depende del lote, de la labor o de ambos?

## Terminado cuando
- [ ] README con el problema, decisiones técnicas, diagrama y cómo correrlo en un comando.
- [ ] Pruebas automáticas en verde y CI en GitHub Actions.
- [ ] Demo pública con usuarios de prueba (y un video corto del flujo offline).
- [ ] Licencia MIT y repo público en GitHub.
- [ ] Enlaces (repo, demo, docs) agregados al caso `cosecha-registro-campo` en el CMS.
