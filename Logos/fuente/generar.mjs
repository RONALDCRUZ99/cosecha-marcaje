// Genera los SVG de PickLog (isotipos, favicon y logotipos).
//
// Uso (desde una carpeta con opentype.js instalado):
//   npm install opentype.js@1.3.4
//   node generar.mjs <Poppins-600.woff> <Poppins-500.woff> <carpeta-de-salida>
//
// Las fuentes Poppins (licencia OFL) se obtienen de @fontsource/poppins
// (files/poppins-latin-600-normal.woff y files/poppins-latin-500-normal.woff).
// El texto del logotipo se convierte en trazos: los SVG no dependen de fuentes instaladas.
import fs from 'node:fs'
import path from 'node:path'
import opentype from 'opentype.js'

const [fuenteMarca, fuenteBajada, salida] = process.argv.slice(2)
function abrir(ruta) {
  const b = fs.readFileSync(ruta)
  return opentype.parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength))
}
const marca = abrir(fuenteMarca)
const bajada = abrir(fuenteBajada)

const C = {
  bosque: '#1F4D37',
  hoja: '#4E9A31', // verde hoja con 3.3:1 sobre papel (el original da 2.4:1)
  hojaOscuro: '#6CB648', // verde original, para fondos oscuros (7.2:1 sobre carbón)
  claro: '#EEF3EF',
  pizarra: '#56616A',
  pizarraOscuro: '#A9B4BC',
}

const r = (n) => Math.round(n * 100) / 100

// ── Geometría del isotipo en una grilla de 64 × 64 ────────────────────────────
const inicio = [12, 36] // inicio del brazo corto del check
const V = [24, 48] // vértice del check
const T = [60, 6] // punta de la flecha
const dir = (() => {
  const v = [T[0] - V[0], T[1] - V[1]]
  const l = Math.hypot(...v)
  return [v[0] / l, v[1] / l]
})()
const largoPunta = 12.5
const anchoPunta = 8
const B = [T[0] - dir[0] * largoPunta, T[1] - dir[1] * largoPunta] // base de la punta
const n = [-dir[1], dir[0]]
const P1 = [B[0] + n[0] * anchoPunta, B[1] + n[1] * anchoPunta]
const P2 = [B[0] - n[0] * anchoPunta, B[1] - n[1] * anchoPunta]
const grosor = 6.5
const holgura = 2.4 // separación entre piezas que se cruzan

// El asta termina un poco dentro de la punta para que no se vea la unión.
const finAsta = [B[0] + dir[0] * 1.5, B[1] + dir[1] * 1.5]
const check = `M${inicio} L${V} L${finAsta.map(r)}`
const punta = `M${T} L${P1.map(r)} L${P2.map(r)} Z`

const yCheck = (x) =>
  x <= V[0]
    ? inicio[1] + (x - inicio[0]) * ((V[1] - inicio[1]) / (V[0] - inicio[0]))
    : V[1] + (x - V[0]) * (dir[1] / dir[0])

// Barras ascendentes: terminan sobre el borde de la jaba o sobre el check, lo que esté más arriba.
const bordeJaba = 35
const baseBarra = (x) => Math.min(yCheck(x), bordeJaba - holgura)
const anchoBarra = 6
const barras = [
  { x: 14, arriba: 22 },
  { x: 23, arriba: 15 },
  { x: 32, arriba: 8 },
]
const barrasPath = barras
  .map(({ x, arriba }) => {
    const x2 = x + anchoBarra
    return `M${x},${arriba} L${x2},${arriba} L${x2},${r(baseBarra(x2))} L${x},${r(baseBarra(x))} Z`
  })
  .join(' ')

// Jaba: bandeja con dos postes redondeados y una ranura entre listones.
const jaba =
  'M5,31 a3.5,3.5 0 0 1 7,0 L12,35 L52,35 L52,31 a3.5,3.5 0 0 1 7,0 L59,52 a5,5 0 0 1 -5,5 L10,57 a5,5 0 0 1 -5,-5 Z'
const ranura = 'M13,46 L51,46'

function isotipo(id, { jabaColor, hojaColor, conBarras = true, conRanura = true, trazo = grosor }) {
  const cortarCheck = `
      <path d="${check}" fill="none" stroke="#000" stroke-width="${trazo + holgura * 2}" stroke-linejoin="miter" stroke-miterlimit="10"/>
      <path d="${punta}" fill="#000" stroke="#000" stroke-width="${holgura * 2}" stroke-linejoin="miter"/>`
  const defs = `
    <mask id="${id}-jaba" maskUnits="userSpaceOnUse" x="0" y="0" width="64" height="64">
      <rect width="64" height="64" fill="#fff"/>${cortarCheck}
      ${conRanura ? `<path d="${ranura}" stroke="#000" stroke-width="2.6"/>` : ''}
    </mask>
    <mask id="${id}-barras" maskUnits="userSpaceOnUse" x="0" y="0" width="64" height="64">
      <rect width="64" height="64" fill="#fff"/>${cortarCheck}
    </mask>`
  return {
    defs,
    cuerpo: `
    <path d="${jaba}" fill="${jabaColor}" mask="url(#${id}-jaba)"/>
    ${conBarras ? `<path d="${barrasPath}" fill="${hojaColor}" mask="url(#${id}-barras)"/>` : ''}
    <path d="${check}" fill="none" stroke="${hojaColor}" stroke-width="${trazo}" stroke-linejoin="miter" stroke-miterlimit="10"/>
    <path d="${punta}" fill="${hojaColor}"/>`,
  }
}

function svg(viewBox, titulo, contenido, defs) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" role="img">
  <title>${titulo}</title>
  <defs>${defs}</defs>${contenido}
</svg>
`
}

function escribir(nombre, contenido) {
  fs.writeFileSync(path.join(salida, nombre), contenido)
  console.log('escrito', nombre)
}

// ── Isotipos ─────────────────────────────────────────────────────────────────
for (const [nombre, colores, titulo, id] of [
  ['picklog-isotipo.svg', { jabaColor: C.bosque, hojaColor: C.hoja }, 'PickLog', 'pl-iso'],
  [
    'picklog-isotipo-oscuro.svg',
    { jabaColor: C.claro, hojaColor: C.hojaOscuro },
    'PickLog',
    'pl-iso-oscuro',
  ],
  [
    'picklog-isotipo-mono.svg',
    { jabaColor: 'currentColor', hojaColor: 'currentColor' },
    'PickLog',
    'pl-iso-mono',
  ],
]) {
  const i = isotipo(id, colores)
  escribir(nombre, svg('0 0 64 64', titulo, i.cuerpo, i.defs))
}

// Favicon: sin barras y con trazos más gruesos para 16–32 px.
{
  const i = isotipo('pl-favicon', {
    jabaColor: C.bosque,
    hojaColor: C.hoja,
    conBarras: false,
    conRanura: false,
    trazo: 8.5,
  })
  escribir('picklog-favicon.svg', svg('0 0 64 64', 'PickLog', i.cuerpo, i.defs))
}

// ── Logotipo horizontal: isotipo + "PickLog" + bajada en español ─────────────
function texto(fuente, contenido, x, y, tam) {
  const p = fuente.getPath(contenido, x, y, tam)
  return { d: p.toPathData(2), ancho: fuente.getAdvanceWidth(contenido, tam) }
}

function logotipo(nombre, id, { jabaColor, hojaColor, textoColor, bajadaColor }) {
  const escala = 1.6 // el isotipo mide 64 × 1.6 = 102.4
  const xTexto = 64 * escala + 22
  const nombreTxt = texto(marca, 'PickLog', xTexto, 66, 66)
  const bajadaTxt = texto(bajada, 'Registro de cosecha y datos', xTexto + 2, 105, 18.5)
  const ancho = Math.ceil(xTexto + Math.max(nombreTxt.ancho, bajadaTxt.ancho + 2) + 4)
  const i = isotipo(id, { jabaColor, hojaColor })
  const cuerpo = `
  <g transform="translate(0 4) scale(${escala})">${i.cuerpo}
  </g>
  <path d="${nombreTxt.d}" fill="${textoColor}"/>
  <path d="${bajadaTxt.d}" fill="${bajadaColor}"/>`
  escribir(nombre, svg(`0 0 ${ancho} 112`, 'PickLog — Registro de cosecha y datos', cuerpo, i.defs))
}

logotipo('picklog-logotipo.svg', 'pl-logo', {
  jabaColor: C.bosque,
  hojaColor: C.hoja,
  textoColor: C.bosque,
  bajadaColor: C.pizarra,
})
logotipo('picklog-logotipo-oscuro.svg', 'pl-logo-oscuro', {
  jabaColor: C.claro,
  hojaColor: C.hojaOscuro,
  textoColor: C.claro,
  bajadaColor: C.pizarraOscuro,
})
