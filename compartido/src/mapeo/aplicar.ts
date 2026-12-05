/**
 * Aplicar un perfil a datos reales y validar un perfil antes de guardarlo.
 */
import { buscarCampo } from './esquema'
import { dividirLista, escribirRuta, leerRuta } from './rutas'
import {
  aplicarTransformacion,
  evaluarRelacion,
  validarTipo,
  type EvaluacionRelacion,
} from './transformar'
import type { ErrorMapeo, Esquema, PerfilMapeo, Relacion } from './tipos'

export interface ResultadoMapeo {
  valor: Record<string, unknown>
  errores: ErrorMapeo[]
}

/** Transforma un registro de origen en un registro de destino según el perfil. */
export function aplicarPerfil(
  perfil: Pick<PerfilMapeo, 'relaciones' | 'esquemaDestino'>,
  origen: unknown,
): ResultadoMapeo {
  const valor: Record<string, unknown> = {}
  const errores: ErrorMapeo[] = []

  const simples = perfil.relaciones.filter((r) => !r.destino.includes('[]'))
  for (const r of simples) {
    const resultado = resolver(r, origen, r.origen, perfil.esquemaDestino, r.destino)
    if (resultado.error) errores.push(resultado.error)
    else if (resultado.valor !== undefined) escribirRuta(valor, r.destino, resultado.valor)
  }

  for (const [listaDestino, relaciones] of agruparListas(perfil.relaciones)) {
    const listaOrigen = listaOrigenDe(relaciones)
    if (listaOrigen === undefined) {
      errores.push({
        campo: `${listaDestino}[]`,
        mensaje: 'Las relaciones de esta lista deben salir de una misma lista de origen',
      })
      continue
    }
    const elementos = leerRuta(origen, listaOrigen)
    if (!Array.isArray(elementos)) {
      errores.push({ campo: listaDestino, mensaje: `El origen "${listaOrigen}" no es una lista` })
      continue
    }
    const salida = elementos.map((elemento, i) => {
      const item: Record<string, unknown> = {}
      for (const r of relaciones) {
        const restoDestino = (dividirLista(r.destino) as { resto: string }).resto
        const restoOrigen = r.origen === undefined ? undefined : dividirLista(r.origen)?.resto
        const resultado = resolver(
          r,
          elemento,
          restoOrigen,
          perfil.esquemaDestino,
          `${listaDestino}[${i}].${restoDestino}`,
          r.destino,
        )
        if (resultado.error) errores.push(resultado.error)
        else if (resultado.valor !== undefined) escribirRuta(item, restoDestino, resultado.valor)
      }
      return item
    })
    escribirRuta(valor, listaDestino, salida)
  }

  errores.push(...faltantes(perfil, valor))
  return { valor, errores }
}

function resolver(
  r: Relacion,
  origen: unknown,
  rutaOrigen: string | undefined,
  esquemaDestino: Esquema,
  campo: string,
  rutaEsquema: string = r.destino,
): { valor?: unknown; error?: ErrorMapeo } {
  let valor: unknown = rutaOrigen !== undefined ? leerRuta(origen, rutaOrigen) : r.constante
  if (typeof valor === 'string' && valor.trim() === '') valor = undefined
  if (valor === undefined || valor === null) {
    if (r.porDefecto !== undefined) valor = r.porDefecto
  }

  const destino = buscarCampo(esquemaDestino, rutaEsquema)
  if (valor === undefined || valor === null) {
    if (destino?.obligatorio) {
      return { error: { campo, mensaje: 'Falta un valor obligatorio' } }
    }
    return { valor: valor === null && destino?.anulable ? null : undefined }
  }

  if (r.equivalencias?.length) {
    const equivalencia = r.equivalencias.find((e) => e.origen === valor)
    if (!equivalencia) {
      return {
        error: { campo, mensaje: `"${String(valor)}" no tiene equivalencia definida`, valor },
      }
    }
    valor = equivalencia.destino
  }

  for (const t of r.transformaciones ?? []) {
    const resultado = aplicarTransformacion(valor, t)
    if (!resultado.ok) return { error: { campo, mensaje: resultado.mensaje, valor } }
    valor = resultado.valor
  }

  if (destino) {
    const motivo = validarTipo(valor, destino)
    if (motivo) return { error: { campo, mensaje: motivo, valor } }
  }
  return { valor }
}

function agruparListas(relaciones: Relacion[]): Map<string, Relacion[]> {
  const grupos = new Map<string, Relacion[]>()
  for (const r of relaciones) {
    const division = dividirLista(r.destino)
    if (!division) continue
    const grupo = grupos.get(division.lista) ?? []
    grupo.push(r)
    grupos.set(division.lista, grupo)
  }
  return grupos
}

/** La lista de origen común a todas las relaciones del grupo (las constantes no cuentan). */
function listaOrigenDe(relaciones: Relacion[]): string | undefined {
  const listas = new Set<string>()
  for (const r of relaciones) {
    if (r.origen === undefined) continue
    const division = dividirLista(r.origen)
    if (!division) return undefined
    listas.add(division.lista)
  }
  return listas.size === 1 ? [...listas][0] : undefined
}

/** Campos obligatorios de primer nivel que quedaron sin valor (las listas se validan aparte). */
function faltantes(
  perfil: Pick<PerfilMapeo, 'relaciones' | 'esquemaDestino'>,
  valor: Record<string, unknown>,
): ErrorMapeo[] {
  const cubiertos = new Set(perfil.relaciones.map((r) => r.destino))
  return perfil.esquemaDestino.campos
    .filter(
      (c) =>
        c.obligatorio &&
        !c.ruta.includes('[]') &&
        !cubiertos.has(c.ruta) &&
        c.tipo !== 'objeto' &&
        leerRuta(valor, c.ruta) === undefined &&
        // Una lista obligatoria se cubre con relaciones de sus elementos.
        !(c.tipo === 'lista' && perfil.relaciones.some((r) => r.destino.startsWith(`${c.ruta}[]`))),
    )
    .map((c) => ({ campo: c.ruta, mensaje: 'Campo obligatorio sin relación' }))
}

// ── Validar un perfil antes de guardarlo ─────────────────────────────────────

export interface ValidacionPerfil {
  valido: boolean
  /** Evaluación (semáforo) de cada relación, en el mismo orden. */
  relaciones: (EvaluacionRelacion & { destino: string })[]
  errores: ErrorMapeo[]
}

/**
 * Un perfil se puede guardar si ninguna relación es 🔴, ningún destino se repite y todos los
 * campos obligatorios del destino están cubiertos. Las relaciones 🟡 sin transformación no
 * bloquean, pero se avisan.
 */
export function validarPerfil(
  perfil: Pick<PerfilMapeo, 'relaciones' | 'esquemaOrigen' | 'esquemaDestino'>,
): ValidacionPerfil {
  const errores: ErrorMapeo[] = []
  const evaluaciones = perfil.relaciones.map((r) => ({
    destino: r.destino,
    ...evaluarRelacion(r, perfil.esquemaOrigen, perfil.esquemaDestino),
  }))

  for (const e of evaluaciones) {
    if (e.estado === 'incompatible' || e.estado === 'campo-inexistente') {
      errores.push({ campo: e.destino, mensaje: e.mensaje })
    }
  }

  const vistos = new Set<string>()
  for (const r of perfil.relaciones) {
    if (vistos.has(r.destino)) errores.push({ campo: r.destino, mensaje: 'Destino repetido' })
    vistos.add(r.destino)
    if (r.destino.includes('[]') && r.origen !== undefined && !r.origen.includes('[]')) {
      errores.push({
        campo: r.destino,
        mensaje: 'Un campo de lista debe relacionarse con un campo de una lista de origen',
      })
    }
  }

  for (const [lista, relaciones] of agruparListas(perfil.relaciones)) {
    if (relaciones.some((r) => r.origen !== undefined) && listaOrigenDe(relaciones) === undefined) {
      errores.push({
        campo: `${lista}[]`,
        mensaje: 'Las relaciones de esta lista deben salir de una misma lista de origen',
      })
    }
  }

  const cubiertos = new Set(perfil.relaciones.map((r) => r.destino))
  for (const c of perfil.esquemaDestino.campos) {
    if (!c.obligatorio || c.tipo === 'objeto' || cubiertos.has(c.ruta)) continue
    if (c.tipo === 'lista' && [...cubiertos].some((d) => d.startsWith(`${c.ruta}[]`))) continue
    // Los obligatorios dentro de una lista solo cuentan si la lista se mapea.
    const division = dividirLista(c.ruta)
    if (division && ![...cubiertos].some((d) => d.startsWith(`${division.lista}[]`))) continue
    errores.push({ campo: c.ruta, mensaje: 'Campo obligatorio sin relación' })
  }

  return { valido: errores.length === 0, relaciones: evaluaciones, errores }
}
