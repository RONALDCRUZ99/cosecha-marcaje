/**
 * Almacén de trabajo del backend. No es una base de datos: guarda colecciones completas como
 * archivos JSON (una por nombre). Suficiente para la demo y fácil de inspeccionar.
 */
import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'

export interface Almacen {
  leer<T>(coleccion: string, porDefecto: () => T): Promise<T>
  escribir<T>(coleccion: string, valor: T): Promise<void>
  /** Borra todas las colecciones. */
  vaciar(): Promise<void>
}

const NOMBRE_VALIDO = /^[a-z0-9-]+$/

function validarNombre(coleccion: string): void {
  if (!NOMBRE_VALIDO.test(coleccion)) {
    throw new Error(`Nombre de colección inválido: "${coleccion}"`)
  }
}

export class AlmacenJson implements Almacen {
  private readonly cola = new Map<string, Promise<void>>()

  constructor(private readonly directorio: string) {}

  async leer<T>(coleccion: string, porDefecto: () => T): Promise<T> {
    validarNombre(coleccion)
    await this.cola.get(coleccion)
    try {
      return JSON.parse(await readFile(this.ruta(coleccion), 'utf8')) as T
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') return porDefecto()
      throw error
    }
  }

  async escribir<T>(coleccion: string, valor: T): Promise<void> {
    validarNombre(coleccion)
    // Las escrituras de una misma colección se encadenan para no pisarse entre sí.
    const anterior = this.cola.get(coleccion) ?? Promise.resolve()
    const actual = anterior.then(() => this.escribirAtomico(coleccion, valor))
    this.cola.set(
      coleccion,
      actual.catch(() => undefined),
    )
    return actual
  }

  async vaciar(): Promise<void> {
    await Promise.all(this.cola.values())
    await rm(this.directorio, { recursive: true, force: true })
  }

  private ruta(coleccion: string): string {
    return join(this.directorio, `${coleccion}.json`)
  }

  /** Escribe en un archivo temporal y lo renombra: nunca queda un JSON a medio escribir. */
  private async escribirAtomico<T>(coleccion: string, valor: T): Promise<void> {
    await mkdir(this.directorio, { recursive: true })
    const destino = this.ruta(coleccion)
    const temporal = `${destino}.${process.pid}.tmp`
    await writeFile(temporal, JSON.stringify(valor), 'utf8')
    await rename(temporal, destino)
  }
}

/** Almacén en memoria, para pruebas. Devuelve copias para imitar la lectura de disco. */
export class AlmacenMemoria implements Almacen {
  private readonly datos = new Map<string, string>()

  async leer<T>(coleccion: string, porDefecto: () => T): Promise<T> {
    validarNombre(coleccion)
    const texto = this.datos.get(coleccion)
    return texto === undefined ? porDefecto() : (JSON.parse(texto) as T)
  }

  async escribir<T>(coleccion: string, valor: T): Promise<void> {
    validarNombre(coleccion)
    this.datos.set(coleccion, JSON.stringify(valor))
  }

  async vaciar(): Promise<void> {
    this.datos.clear()
  }
}
