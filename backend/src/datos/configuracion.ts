/**
 * Validación de la configuración de cosecha que edita administración: tarifas, meta, bono,
 * peso promedio, tolerancia y patrones de lectura de los escáneres.
 */
import type { ConfiguracionCosecha } from './generador'

export interface ErrorCampo {
  campo: string
  mensaje: string
}

const entero = (v: unknown, min: number, max: number) =>
  Number.isInteger(v) && (v as number) >= min && (v as number) <= max
const numero = (v: unknown, min: number, max: number) =>
  typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max

function regexValida(patron: unknown): boolean {
  if (typeof patron !== 'string' || patron.length === 0 || patron.length > 200) return false
  try {
    new RegExp(patron)
    return true
  } catch {
    return false
  }
}

/** Devuelve la configuración normalizada o la lista de errores por campo. */
export function validarConfiguracion(
  entrada: unknown,
): { ok: true; valor: ConfiguracionCosecha } | { ok: false; errores: ErrorCampo[] } {
  const errores: ErrorCampo[] = []
  const e = (campo: string, mensaje: string) => errores.push({ campo, mensaje })
  const c = (entrada ?? {}) as Partial<ConfiguracionCosecha>
  const p = (c.parametrosPago ?? {}) as Partial<ConfiguracionCosecha['parametrosPago']>
  const l = (c.lectura ?? {}) as Partial<ConfiguracionCosecha['lectura']>

  if (!entero(p.tarifaJaba, 0, 100_000))
    e('parametrosPago.tarifaJaba', 'Monto en céntimos, entero de 0 a 100 000')
  if (!entero(p.tarifaHora, 0, 100_000))
    e('parametrosPago.tarifaHora', 'Monto en céntimos, entero de 0 a 100 000')
  if (!entero(p.bonoJabaSobreMeta, 0, 100_000)) {
    e('parametrosPago.bonoJabaSobreMeta', 'Monto en céntimos, entero de 0 a 100 000')
  }
  if (!entero(p.metaJabasDia, 1, 1000)) e('parametrosPago.metaJabasDia', 'Entero de 1 a 1000')
  if (!numero(c.pesoPromedioKg, 0.1, 100)) e('pesoPromedioKg', 'Número de 0.1 a 100 kg')
  if (!numero(c.toleranciaConciliacion, 0, 50)) e('toleranciaConciliacion', 'Porcentaje de 0 a 50')
  if (!regexValida(l.patronSku)) e('lectura.patronSku', 'Expresión regular inválida')
  if (!regexValida(l.patronTrabajador)) e('lectura.patronTrabajador', 'Expresión regular inválida')
  if (l.patronSku !== undefined && l.patronSku === l.patronTrabajador) {
    e('lectura.patronTrabajador', 'Debe distinguirse del patrón de las jabas')
  }
  if (!(l.minutosMaxGrupo === null || entero(l.minutosMaxGrupo, 1, 600))) {
    e('lectura.minutosMaxGrupo', 'Vacío (sin límite) o entero de 1 a 600 minutos')
  }

  if (errores.length > 0) return { ok: false, errores }
  return {
    ok: true,
    valor: {
      parametrosPago: {
        tarifaJaba: p.tarifaJaba as number,
        tarifaHora: p.tarifaHora as number,
        metaJabasDia: p.metaJabasDia as number,
        bonoJabaSobreMeta: p.bonoJabaSobreMeta as number,
      },
      pesoPromedioKg: c.pesoPromedioKg as number,
      toleranciaConciliacion: c.toleranciaConciliacion as number,
      lectura: {
        patronSku: l.patronSku as string,
        patronTrabajador: l.patronTrabajador as string,
        minutosMaxGrupo: (l.minutosMaxGrupo ?? null) as number | null,
      },
    },
  }
}
