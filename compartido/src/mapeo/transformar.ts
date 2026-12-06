/**
 * Transformaciones de valores y validación de tipos: lo que hace que "el tipo de dato que se
 * envía sea igual al que la API espera".
 */
import { aCentimos } from '../dinero'
import { buscarCampo } from './esquema'
import { escribirFecha, esFechaValida, leerFecha } from './fechas'
import type {
  CampoEsquema,
  Esquema,
  EstadoRelacion,
  FormatoFecha,
  Relacion,
  TipoDato,
  Transformacion,
} from './tipos'

export type Resultado = { ok: true; valor: unknown } | { ok: false; mensaje: string }

const ok = (valor: unknown): Resultado => ({ ok: true, valor })
const falla = (mensaje: string): Resultado => ({ ok: false, mensaje })

function redondear(n: number, decimales: number): number {
  const factor = 10 ** decimales
  return Math.round((n + Math.sign(n) * Number.EPSILON) * factor) / factor
}

export function aplicarTransformacion(valor: unknown, t: Transformacion): Resultado {
  switch (t.tipo) {
    case 'fecha': {
      if (typeof valor !== 'string') return falla(`Se esperaba una fecha ${t.desde}`)
      const partes = leerFecha(valor.trim(), t.desde)
      if (!partes) return falla(`"${valor}" no es una fecha válida en formato ${t.desde}`)
      return ok(escribirFecha(partes, t.hacia))
    }
    case 'mayusculas':
    case 'minusculas':
    case 'recortar': {
      if (typeof valor !== 'string') return falla('Se esperaba texto')
      if (t.tipo === 'mayusculas') return ok(valor.toUpperCase())
      if (t.tipo === 'minusculas') return ok(valor.toLowerCase())
      return ok(valor.trim())
    }
    case 'rellenarIzquierda': {
      if (valor === null || valor === undefined) return falla('No hay valor para rellenar')
      return ok(String(valor).padStart(t.largo, t.caracter || '0'))
    }
    case 'aTexto': {
      if (typeof valor === 'object' && valor !== null) return falla('No se puede convertir a texto')
      return ok(String(valor))
    }
    case 'aNumero':
    case 'aEntero': {
      const n = comoNumero(valor)
      if (n === undefined) return falla(`"${String(valor)}" no es un número`)
      if (t.tipo === 'aEntero' && !Number.isInteger(n)) return falla(`${n} no es un número entero`)
      return ok(n)
    }
    case 'centimosADecimal': {
      if (!Number.isInteger(valor)) return falla('Se esperaban céntimos (entero)')
      return ok(redondear((valor as number) / 100, 2))
    }
    case 'decimalACentimos': {
      if (typeof valor !== 'number' || !Number.isFinite(valor))
        return falla('Se esperaba un número')
      return ok(aCentimos(valor))
    }
    case 'minutosAHoras': {
      if (typeof valor !== 'number' || !Number.isFinite(valor)) return falla('Se esperaban minutos')
      return ok(redondear(valor / 60, t.decimales))
    }
    case 'redondear': {
      if (typeof valor !== 'number' || !Number.isFinite(valor))
        return falla('Se esperaba un número')
      return ok(redondear(valor, t.decimales))
    }
  }
}

/** Acepta números o textos numéricos (con coma o punto decimal). */
function comoNumero(valor: unknown): number | undefined {
  if (typeof valor === 'number') return Number.isFinite(valor) ? valor : undefined
  if (typeof valor !== 'string') return undefined
  let texto = valor.trim()
  if (texto === '') return undefined
  if (texto.includes(',') && !texto.includes('.')) texto = texto.replace(',', '.')
  if (!/^[-+]?\d+(\.\d+)?$/.test(texto)) return undefined
  return Number(texto)
}

/** ¿El valor cumple el tipo que el campo de destino espera? Devuelve el motivo si no. */
export function validarTipo(valor: unknown, campo: CampoEsquema): string | undefined {
  if (valor === null) return campo.anulable ? undefined : 'No admite valores vacíos'
  switch (campo.tipo) {
    case 'texto':
      return typeof valor === 'string' ? undefined : 'Debe ser texto'
    case 'entero':
      return Number.isInteger(valor) ? undefined : 'Debe ser un número entero'
    case 'decimal': {
      if (typeof valor !== 'number' || !Number.isFinite(valor)) return 'Debe ser un número'
      if (campo.decimales !== undefined) {
        const escalado = valor * 10 ** campo.decimales
        if (Math.abs(Math.round(escalado) - escalado) > 1e-6) {
          return `Admite como máximo ${campo.decimales} decimales`
        }
      }
      return undefined
    }
    case 'booleano':
      return typeof valor === 'boolean' ? undefined : 'Debe ser verdadero o falso'
    case 'fecha': {
      const formato = campo.formato ?? 'AAAA-MM-DD'
      return esFechaValida(valor, formato) ? undefined : `Debe ser una fecha ${formato} válida`
    }
    case 'fechaHora':
      return typeof valor === 'string' && !Number.isNaN(Date.parse(valor))
        ? undefined
        : 'Debe ser fecha y hora ISO'
    case 'lista':
      return Array.isArray(valor) ? undefined : 'Debe ser una lista'
    case 'objeto':
      return typeof valor === 'object' && !Array.isArray(valor) ? undefined : 'Debe ser un objeto'
    case 'desconocido':
      return undefined
  }
}

// ── Semáforo del mapeador (sin datos, solo con los esquemas) ─────────────────

export interface TipoEfectivo {
  tipo: TipoDato
  formato?: FormatoFecha
  tipoElemento?: TipoDato
}

/** Tipo que resulta de aplicar una transformación, sin necesidad de datos. */
export function tipoTras(entrada: TipoEfectivo, t: Transformacion): TipoEfectivo {
  switch (t.tipo) {
    case 'fecha':
      return { tipo: 'fecha', formato: t.hacia }
    case 'mayusculas':
    case 'minusculas':
    case 'recortar':
    case 'rellenarIzquierda':
    case 'aTexto':
      return { tipo: 'texto' }
    case 'aNumero':
    case 'centimosADecimal':
    case 'minutosAHoras':
      return { tipo: 'decimal' }
    case 'aEntero':
    case 'decimalACentimos':
      return { tipo: 'entero' }
    case 'redondear':
      return {
        tipo: t.decimales === 0 ? 'entero' : entrada.tipo === 'entero' ? 'entero' : 'decimal',
      }
  }
}

export interface EvaluacionRelacion {
  estado: EstadoRelacion
  mensaje: string
  /** Transformaciones sugeridas para pasar a 🟢 (si el estado es 🟡). */
  sugerencia?: Transformacion[]
}

/**
 * Semáforo de una relación: 🟢 `ok`, 🟡 `requiere-transformacion` (con sugerencia),
 * 🔴 `incompatible` o `campo-inexistente`.
 */
export function evaluarRelacion(
  relacion: Relacion,
  esquemaOrigen: Esquema,
  esquemaDestino: Esquema,
): EvaluacionRelacion {
  const destino = buscarCampoMapeable(esquemaDestino, relacion.destino)
  if (!destino) {
    return {
      estado: 'campo-inexistente',
      mensaje: `El destino no tiene el campo «${relacion.destino}»`,
    }
  }

  let tipo: TipoEfectivo
  if (relacion.origen !== undefined) {
    const origen = buscarCampoMapeable(esquemaOrigen, relacion.origen)
    if (!origen) {
      return {
        estado: 'campo-inexistente',
        mensaje: `El origen ya no tiene el campo «${relacion.origen}»`,
      }
    }
    tipo = {
      tipo: origen.tipo,
      ...(origen.formato ? { formato: origen.formato } : {}),
      ...(origen.tipoElemento ? { tipoElemento: origen.tipoElemento } : {}),
    }
  } else if (relacion.constante !== undefined) {
    tipo = tipoDeConstante(relacion.constante)
  } else {
    return { estado: 'incompatible', mensaje: 'La relación no tiene origen ni valor constante' }
  }

  if (relacion.equivalencias?.length) {
    const primero = relacion.equivalencias.find((e) => e.destino !== null)
    if (primero) tipo = tipoDeConstante(primero.destino)
  }
  for (const t of relacion.transformaciones ?? []) tipo = tipoTras(tipo, t)

  return compararTipos(tipo, destino)
}

function tipoDeConstante(v: unknown): TipoEfectivo {
  if (typeof v === 'number') return { tipo: Number.isInteger(v) ? 'entero' : 'decimal' }
  if (typeof v === 'boolean') return { tipo: 'booleano' }
  if (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v)) {
    return { tipo: 'fecha', formato: 'AAAA-MM-DD' }
  }
  return { tipo: typeof v === 'string' ? 'texto' : 'desconocido' }
}

function compararTipos(tipo: TipoEfectivo, destino: CampoEsquema): EvaluacionRelacion {
  const esperado = destino.tipo
  const formatoDestino = destino.formato ?? 'AAAA-MM-DD'
  const verde = (mensaje = 'Tipos compatibles'): EvaluacionRelacion => ({ estado: 'ok', mensaje })
  const amarillo = (mensaje: string, sugerencia: Transformacion[]): EvaluacionRelacion => ({
    estado: 'requiere-transformacion',
    mensaje,
    sugerencia,
  })
  const rojo = (mensaje: string): EvaluacionRelacion => ({ estado: 'incompatible', mensaje })

  if (esperado === 'desconocido' || tipo.tipo === 'desconocido') {
    return verde('Tipo no determinado: se valida al aplicar')
  }
  if (tipo.tipo === 'fecha' && esperado === 'fecha') {
    const formato = tipo.formato ?? 'AAAA-MM-DD'
    return formato === formatoDestino
      ? verde()
      : amarillo(`Convertir la fecha de ${formato} a ${formatoDestino}`, [
          { tipo: 'fecha', desde: formato, hacia: formatoDestino },
        ])
  }
  if (tipo.tipo === esperado) {
    if (esperado === 'lista' && destino.tipoElemento && tipo.tipoElemento) {
      return tipo.tipoElemento === destino.tipoElemento
        ? verde()
        : rojo(`Lista de ${tipo.tipoElemento}, se espera lista de ${destino.tipoElemento}`)
    }
    return verde()
  }
  if (tipo.tipo === 'entero' && esperado === 'decimal')
    return verde('Un entero es un decimal válido')

  const de = tipo.tipo
  if (esperado === 'texto' && (de === 'entero' || de === 'decimal' || de === 'booleano')) {
    return amarillo(`Convertir ${de} a texto`, [{ tipo: 'aTexto' }])
  }
  if (esperado === 'texto' && de === 'fecha') {
    return amarillo('Usar la fecha como texto', [{ tipo: 'aTexto' }])
  }
  if (de === 'texto' && esperado === 'entero') {
    return amarillo('Convertir texto a entero (falla si el texto no es un número)', [
      { tipo: 'aEntero' },
    ])
  }
  if (de === 'texto' && esperado === 'decimal') {
    return amarillo('Convertir texto a número (falla si el texto no es un número)', [
      { tipo: 'aNumero' },
    ])
  }
  if (de === 'decimal' && esperado === 'entero') {
    return amarillo('Redondear a entero', [{ tipo: 'redondear', decimales: 0 }])
  }
  return rojo(`No se puede convertir ${de} en ${esperado}`)
}

/** Busca un campo que pueda ser origen o destino de una relación (no listas de objetos). */
function buscarCampoMapeable(esquema: Esquema, ruta: string): CampoEsquema | undefined {
  return buscarCampo(esquema, ruta)
}
