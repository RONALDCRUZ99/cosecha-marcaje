/**
 * Usuarios DEMO. Sus credenciales son públicas a propósito (ver CREDENCIALES-DEMO.md en la
 * raíz) y se muestran en la pantalla de ingreso. En un sistema real la identidad vendría de
 * un proveedor de identidad (SSO), no de esta lista.
 *
 * Aun así se guarda solo el hash de la clave (scrypt + sal) y se compara en tiempo constante,
 * como se haría en producción.
 */
import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto'
import type { Usuario } from '@compartido/tipos'

interface UsuarioConClave extends Usuario {
  sal: Buffer
  hash: Buffer
}

const LARGO_HASH = 32

function hashear(clave: string, sal: Buffer): Buffer {
  return scryptSync(clave, sal, LARGO_HASH)
}

function crearUsuario(usuario: Usuario, clave: string): UsuarioConClave {
  const sal = randomBytes(16)
  return { ...usuario, sal, hash: hashear(clave, sal) }
}

const CLAVE_DEMO = 'demo2026'

const USUARIOS: UsuarioConClave[] = [
  crearUsuario(
    { id: 'U-ADMIN', usuario: 'admin.demo', nombre: 'Administración', rol: 'admin' },
    CLAVE_DEMO,
  ),
  crearUsuario(
    { id: 'U-CAMPO', usuario: 'campo.demo', nombre: 'Encargado de campo', rol: 'campo' },
    CLAVE_DEMO,
  ),
]

function sinClave({ id, usuario, nombre, rol }: UsuarioConClave): Usuario {
  return { id, usuario, nombre, rol }
}

/** Devuelve el usuario si la clave es correcta; si no, `undefined` (sin decir qué falló). */
export function autenticar(usuario: string, clave: string): Usuario | undefined {
  const encontrado = USUARIOS.find((u) => u.usuario === usuario.trim().toLowerCase())
  // Se calcula el hash aunque el usuario no exista, para no revelar por tiempo si existe.
  const sal = encontrado?.sal ?? randomBytes(16)
  const calculado = hashear(clave, sal)
  if (!encontrado || !timingSafeEqual(calculado, encontrado.hash)) return undefined
  return sinClave(encontrado)
}

export function buscarUsuario(id: string): Usuario | undefined {
  const encontrado = USUARIOS.find((u) => u.id === id)
  return encontrado ? sinClave(encontrado) : undefined
}

/** Lo que la pantalla de ingreso puede mostrar (usuario y rol, sin claves). */
export function usuariosDemoPublicos(): Pick<Usuario, 'usuario' | 'nombre' | 'rol'>[] {
  return USUARIOS.map(({ usuario, nombre, rol }) => ({ usuario, nombre, rol }))
}
