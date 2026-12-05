# compartido

Dominio de la cosecha en **TypeScript puro** (sin dependencias de runtime), usado por
`backend/` y `frontend/` mediante el alias `@compartido/*`.

- `tipos.ts` — modelo canónico (usuarios, catálogos, contexto de labor, jaba, log).
- `dinero.ts` — montos en céntimos enteros.
- `pago.ts` — destajo, jornal y mixto por día.
- `horas.ts` — minutos trabajados.
- `marcaje.ts` — motor de lecturas (QR trabajador → SKU de jabas).
- `conciliacion.ts` — parte diario vs. jabas marcadas.
- `preplanilla.ts` — monto referencial y resúmenes.

```
npm install
npm test
```
