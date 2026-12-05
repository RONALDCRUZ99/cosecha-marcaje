import { mkdtemp, readdir, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { AlmacenJson, AlmacenMemoria, type Almacen } from '../almacen/almacen'

describe.each([
  ['JSON en disco', 'json'],
  ['memoria', 'memoria'],
] as const)('almacén (%s)', (_, tipo) => {
  let directorio: string
  let almacen: Almacen

  beforeEach(async () => {
    directorio = await mkdtemp(join(tmpdir(), 'cosecha-almacen-'))
    almacen = tipo === 'json' ? new AlmacenJson(join(directorio, 'datos')) : new AlmacenMemoria()
  })

  afterEach(async () => {
    await rm(directorio, { recursive: true, force: true })
  })

  it('devuelve el valor por defecto si la colección no existe', async () => {
    expect(await almacen.leer('jabas', () => [])).toEqual([])
  })

  it('guarda y lee una colección', async () => {
    await almacen.escribir('jabas', [{ sku: 'J-000001' }])
    expect(await almacen.leer('jabas', () => [])).toEqual([{ sku: 'J-000001' }])
  })

  it('no comparte referencias: modificar lo leído no cambia lo guardado', async () => {
    await almacen.escribir('lista', [1])
    const leida = await almacen.leer<number[]>('lista', () => [])
    leida.push(2)
    expect(await almacen.leer('lista', () => [])).toEqual([1])
  })

  it('escrituras simultáneas de la misma colección no se pisan (la última gana)', async () => {
    await Promise.all(Array.from({ length: 20 }, (_, i) => almacen.escribir('contador', i)))
    expect(await almacen.leer('contador', () => -1)).toBe(19)
  })

  it('rechaza nombres de colección que podrían salir de la carpeta', async () => {
    await expect(almacen.escribir('../fuera', 1)).rejects.toThrow('inválido')
    await expect(almacen.leer('a/b', () => 1)).rejects.toThrow('inválido')
  })

  it('vaciar borra todo', async () => {
    await almacen.escribir('jabas', [1])
    await almacen.vaciar()
    expect(await almacen.leer('jabas', () => 'vacío')).toBe('vacío')
  })

  if (tipo === 'json') {
    it('no deja archivos temporales', async () => {
      await almacen.escribir('jabas', [1, 2, 3])
      expect(await readdir(join(directorio, 'datos'))).toEqual(['jabas.json'])
    })
  }
})
