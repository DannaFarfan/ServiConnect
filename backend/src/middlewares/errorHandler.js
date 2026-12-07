import mongoose from 'mongoose';

export function notFoundHandler(req, res) {
  res.status(404).json({
    ok: false,
    mensaje: `Ruta no encontrada: ${req.method} ${req.originalUrl}`,
  });
}

export function errorHandler(err, _req, res, _next) {
  if (err.code === 11000) {
    const campo = Object.keys(err.keyPattern || {})[0] || 'campo';
    return res.status(409).json({
      ok: false,
      mensaje: `Ya existe un registro con ese ${campo}`,
    });
  }

  if (err instanceof mongoose.Error.ValidationError) {
    const errores = Object.values(err.errors).map((e) => e.message);
    return res.status(400).json({
      ok: false,
      mensaje: 'Error de validación en los datos enviados',
      errores,
    });
  }

  if (err instanceof mongoose.Error.CastError) {
    return res.status(400).json({
      ok: false,
      mensaje: `Identificador inválido para el campo ${err.path}`,
    });
  }

  const status = err.statusCode || 500;
  res.status(status).json({
    ok: false,
    mensaje: err.message || 'Error interno del servidor',
  });
}
