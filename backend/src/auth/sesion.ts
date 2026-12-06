/**
 * Tokens de sesión firmados (JWT HS256) y middlewares de autorización por rol.
 */
import type { MiddlewareHandler } from 'hono'
import { HTTPException } from 'hono/http-exception'
import { sign, verify } from 'hono/jwt'
import type { Rol, Usuario } from '@compartido/tipos'
import { buscarUsuario } from './usuarios'

export interface VariablesSesion {
  usuario: Usuario
}

interface CargaToken {
  sub: string
  rol: Rol
  iat: number
  exp: number
  [clave: string]: unknown
}

export async function emitirToken(
  usuario: Usuario,
  secreto: string,
  horas: number,
  ahora: Date = new Date(),
): Promise<{ token: string; expira: string }> {
  const iat = Math.floor(ahora.getTime() / 1000)
  const exp = iat + horas * 3600
  const carga: CargaToken = { sub: usuario.id, rol: usuario.rol, iat, exp }
  return {
    token: await sign(carga, secreto, 'HS256'),
    expira: new Date(exp * 1000).toISOString(),
  }
}

/**
 * Exige un token válido y deja el usuario en `c.var.usuario`. El vencimiento se compara con
 * `reloj` (el mismo que emite los tokens), no con la hora del sistema: así las pruebas con
 * un reloj fijo no dependen del día en que se corren.
 */
export function requiereSesion(
  secreto: string,
  reloj: () => Date = () => new Date(),
): MiddlewareHandler<{ Variables: VariablesSesion }> {
  return async (c, next) => {
    const cabecera = c.req.header('Authorization') ?? ''
    const [esquema, token] = cabecera.split(' ')
    if (esquema !== 'Bearer' || !token) {
      throw new HTTPException(401, { message: 'Falta iniciar sesión' })
    }
    let carga: CargaToken
    try {
      carga = (await verify(token, secreto, { alg: 'HS256', exp: false, iat: false })) as CargaToken
    } catch {
      throw new HTTPException(401, { message: 'Sesión inválida o vencida' })
    }
    if (typeof carga.exp !== 'number' || carga.exp * 1000 <= reloj().getTime()) {
      throw new HTTPException(401, { message: 'Sesión inválida o vencida' })
    }
    const usuario = buscarUsuario(carga.sub)
    if (!usuario) throw new HTTPException(401, { message: 'Sesión inválida o vencida' })
    c.set('usuario', usuario)
    await next()
  }
}

/** Exige que el usuario de la sesión tenga uno de los roles indicados. */
export function requiereRol(...roles: Rol[]): MiddlewareHandler<{ Variables: VariablesSesion }> {
  return async (c, next) => {
    if (!roles.includes(c.var.usuario.rol)) {
      throw new HTTPException(403, { message: 'No tiene permiso para esta acción' })
    }
    await next()
  }
}
