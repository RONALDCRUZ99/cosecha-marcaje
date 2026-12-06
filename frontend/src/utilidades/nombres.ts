/** Nombres de personas tal como vienen de la planilla ("APELLIDOS, NOMBRES"). */

/** "QUISPE FLORES, ANA" → "Quispe Flores, Ana" */
export function nombreLegible(nombre: string): string {
  return nombre
    .toLocaleLowerCase('es-PE')
    .replace(
      /(^|[\s,'-])(\p{L})/gu,
      (_, sep: string, l: string) => sep + l.toLocaleUpperCase('es-PE'),
    )
}

/** "QUISPE FLORES, ANA" → "AQ" (nombre y primer apellido). */
export function iniciales(nombre: string): string {
  const [apellidos = '', nombres = ''] = nombre.split(',')
  return `${nombres.trim()[0] ?? ''}${apellidos.trim()[0] ?? ''}`.toUpperCase()
}
