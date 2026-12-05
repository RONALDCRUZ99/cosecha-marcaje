import type { ContextoLabor, Jaba, ParametrosPago, Trabajador } from '../tipos'

export const parametros: ParametrosPago = {
  tarifaJaba: 150, // S/ 1.50 por jaba
  tarifaHora: 1000, // S/ 10.00 por hora
  metaJabasDia: 40,
  bonoJabaSobreMeta: 50, // S/ 0.50 por jaba sobre la meta
}

export const contexto: ContextoLabor = {
  fecha: '2026-12-05',
  fundoId: 'F1',
  loteId: 'L1',
  centroCostoId: 'CC1',
  actividadId: 'ACT-COSECHA',
  laborId: 'LAB-RECOLECCION',
  usuarioId: 'U-CAMPO',
  dispositivo: 'demo-apk',
}

export function trabajador(parcial: Partial<Trabajador> & Pick<Trabajador, 'id'>): Trabajador {
  return {
    identificador: `4${parcial.id.padStart(7, '0')}`,
    nombre: `Trabajador ${parcial.id}`,
    estado: 'activo',
    tipoPlanillaId: 'TP-OBREROS',
    tipoPago: 'destajo',
    ...parcial,
  }
}

let secuencia = 0
export function jaba(parcial: Partial<Jaba> & Pick<Jaba, 'trabajadorId'>): Jaba {
  secuencia++
  return {
    ...contexto,
    id: `J${secuencia}`,
    sku: `J-${String(secuencia).padStart(6, '0')}`,
    fechaHora: `${parcial.fecha ?? contexto.fecha}T08:00:00`,
    origen: 'qr',
    anulada: false,
    ...parcial,
  }
}

/** Crea `n` jabas iguales salvo el id/SKU. */
export function jabas(n: number, parcial: Partial<Jaba> & Pick<Jaba, 'trabajadorId'>): Jaba[] {
  return Array.from({ length: n }, () => jaba(parcial))
}
