import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { User } from '../models/User.js';

export function generarToken(user) {
  return jwt.sign(
    {
      id: user._id,
      rol: user.rol,
      email: user.email,
    },
    env.jwtSecret,
    { expiresIn: env.jwtExpiresIn }
  );
}

export async function authenticate(req, res, next) {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({
        ok: false,
        mensaje: 'Acceso no autorizado: token JWT faltante o inválido',
      });
    }

    const token = authHeader.split(' ')[1];
    const payload = jwt.verify(token, env.jwtSecret);
    const user = await User.findById(payload.id);

    if (!user) {
      return res.status(401).json({
        ok: false,
        mensaje: 'El usuario asociado al token ya no existe',
      });
    }

    req.user = user;
    next();
  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      return res.status(401).json({
        ok: false,
        mensaje: 'Tu sesión ha expirado. Por favor inicia sesión nuevamente.',
      });
    }
    return res.status(401).json({
      ok: false,
      mensaje: 'Token JWT inválido',
    });
  }
}
