export function authorize(...rolesPermitidos) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        ok: false,
        mensaje: 'Debes iniciar sesión para acceder a este recurso',
      });
    }

    if (!rolesPermitidos.includes(req.user.rol)) {
      return res.status(403).json({
        ok: false,
        mensaje: `Acceso denegado: se requiere rol ${rolesPermitidos.join(' o ')}`,
      });
    }

    next();
  };
}
