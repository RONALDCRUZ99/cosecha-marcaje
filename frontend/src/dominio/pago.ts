import type { Centimos } from './dinero'
import type { ParametrosPago, TipoPago } from './tipos'

/** Lo trabajado por una persona en un día. */
export interface ProduccionDia {
  jabas: number
  minutos: number
}

/**
 * Regla del bono del pago mixto. La demo usa "por cada jaba sobre la meta"; la interfaz deja
 * lugar para otras reglas (p. ej. por tramos) sin tocar el resto del cálculo.
 */
export type ReglaBono = (jabas: number, parametros: ParametrosPago) => Centimos

export const bonoPorJabaSobreMeta: ReglaBono = (jabas, parametros) =>
  Math.max(0, jabas - parametros.metaJabasDia) * parametros.bonoJabaSobreMeta

/** Pago por horas, en céntimos, redondeado al céntimo. Las horas van en minutos enteros. */
export function pagoPorTiempo(minutos: number, tarifaHora: Centimos): Centimos {
  return Math.round((minutos * tarifaHora) / 60)
}

/**
 * Monto bruto referencial de un trabajador en un día. No aplica reglas legales de planilla
 * (beneficios, descuentos, regímenes): es solo para la pre-planilla de la demo.
 *
 * El cálculo es por día porque la meta del pago mixto es por trabajador y día.
 */
export function calcularPagoDia(
  tipoPago: TipoPago,
  produccion: ProduccionDia,
  parametros: ParametrosPago,
  reglaBono: ReglaBono = bonoPorJabaSobreMeta,
): Centimos {
  validarProduccion(produccion)
  switch (tipoPago) {
    case 'destajo':
      return produccion.jabas * parametros.tarifaJaba
    case 'jornal':
      return pagoPorTiempo(produccion.minutos, parametros.tarifaHora)
    case 'mixto':
      return (
        pagoPorTiempo(produccion.minutos, parametros.tarifaHora) +
        reglaBono(produccion.jabas, parametros)
      )
  }
}

function validarProduccion({ jabas, minutos }: ProduccionDia): void {
  if (!Number.isInteger(jabas) || jabas < 0) {
    throw new RangeError(`Cantidad de jabas inválida: ${jabas}`)
  }
  if (!Number.isInteger(minutos) || minutos < 0) {
    throw new RangeError(`Minutos inválidos: ${minutos}`)
  }
}
