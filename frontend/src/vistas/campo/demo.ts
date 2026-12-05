/**
 * Datos de DEMOSTRACIÓN de la pantalla de marcaje. El motor de lecturas y los trabajadores son
 * los reales (`@compartido/marcaje` y `/api/trabajadores`); lo que se simula aquí es el lugar de
 * trabajo elegido y lo que entregaría el escáner. En la fase 9 llegan el inicio de labor, el
 * lector de códigos y la cola sin conexión.
 */
import type { ConfigLectura } from '@compartido/marcaje'
import type { ContextoLabor, Trabajador } from '@compartido/tipos'

export const contextoDemo: ContextoLabor & {
  fundo: string
  lote: string
  centroCosto: string
  labor: string
} = {
  fecha: new Date().toISOString().slice(0, 10),
  fundoId: 'F1',
  loteId: 'L-101',
  centroCostoId: 'CC-101',
  actividadId: 'ACT-COSECHA',
  laborId: 'LAB-RECOLECCION',
  usuarioId: 'U-CAMPO',
  dispositivo: 'web-demo',
  fundo: 'Las Palmeras',
  lote: 'Lote 101',
  centroCosto: 'COS-101',
  labor: 'Recolección',
}

/** Mismos patrones que la configuración de ejemplo del backend. */
export const configLecturaDemo: ConfigLectura = {
  patronSku: '^J-\\d{6}$',
  patronTrabajador: '^\\d{8}$',
  minutosMaxGrupo: null,
}

export const META_DEMO = 35

/**
 * Lo que "leería" el escáner en la demo, en orden: fotocheck → jabas (con una lectura doble
 * del mismo SKU) → otro fotocheck → jabas, una jaba que ya es de otro trabajador y un fotocheck
 * de alguien que no está activo.
 */
export function guionDeLecturas(trabajadores: Trabajador[]): string[] {
  const activos = trabajadores.filter((t) => t.estado === 'activo')
  const inactivo = trabajadores.find((t) => t.estado !== 'activo')
  const [a, b] = activos
  if (!a || !b) return []
  const sku = (n: number) => `J-${String(900000 + n).padStart(6, '0')}`
  return [
    a.identificador,
    sku(1),
    sku(2),
    sku(2), // el otro lado de la misma jaba
    sku(3),
    b.identificador,
    sku(4),
    sku(1), // ya es del trabajador anterior
    sku(5),
    ...(inactivo ? [inactivo.identificador] : []),
    a.identificador,
    sku(6),
  ]
}

/** "QUISPE FLORES, ANA" → "Quispe Flores, Ana" */
export function nombreLegible(nombre: string): string {
  return nombre
    .toLocaleLowerCase('es-PE')
    .replace(
      /(^|[\s,'-])(\p{L})/gu,
      (_, sep: string, l: string) => sep + l.toLocaleUpperCase('es-PE'),
    )
}

export function iniciales(nombre: string): string {
  const [apellidos = '', nombres = ''] = nombre.split(',')
  return `${nombres.trim()[0] ?? ''}${apellidos.trim()[0] ?? ''}`.toUpperCase()
}
