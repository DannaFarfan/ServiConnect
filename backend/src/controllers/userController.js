import { User } from '../models/User.js';

export async function getMe(req, res) {
  res.json({
    ok: true,
    usuario: req.user,
  });
}

export async function updateMe(req, res, next) {
  try {
    const {
      nombre,
      telefono,
      direccion,
      municipio,
      zonas_cobertura,
      tarifa_base,
      descripcion,
      experiencia,
      password_actual,
      password_nueva,
    } = req.body;

    const usuario = await User.findById(req.user._id).select('+password');
    if (!usuario) {
      return res.status(404).json({ ok: false, mensaje: 'Usuario no encontrado' });
    }

    if (nombre !== undefined) usuario.nombre = nombre;
    if (telefono !== undefined) usuario.telefono = telefono;
    if (direccion !== undefined) usuario.direccion = direccion;
    if (municipio !== undefined) usuario.municipio = String(municipio).trim();

    if (usuario.rol === 'tecnico') {
      if (zonas_cobertura !== undefined) {
        if (!Array.isArray(zonas_cobertura) || zonas_cobertura.length === 0) {
          return res.status(400).json({
            ok: false,
            mensaje: 'Debes mantener al menos un municipio en zonas_cobertura',
          });
        }
        usuario.zonas_cobertura = [
          ...new Set(zonas_cobertura.map((z) => String(z).trim()).filter(Boolean)),
        ];
      }
      if (tarifa_base !== undefined) usuario.tarifa_base = Number(tarifa_base);
      if (descripcion !== undefined) usuario.descripcion = descripcion;
      if (experiencia !== undefined) usuario.experiencia = experiencia;
    }

    // HU-11: para cambiar contraseña se requiere contraseña actual
    if (password_nueva) {
      if (!password_actual) {
        return res.status(400).json({
          ok: false,
          mensaje: 'Debes ingresar tu contraseña actual para establecer una nueva contraseña',
        });
      }
      const valida = await usuario.compararPassword(password_actual);
      if (!valida) {
        return res.status(400).json({
          ok: false,
          mensaje: 'La contraseña actual es incorrecta',
        });
      }
      if (String(password_nueva).length < 6) {
        return res.status(400).json({
          ok: false,
          mensaje: 'La nueva contraseña debe tener al menos 6 caracteres',
        });
      }
      usuario.password = password_nueva;
    }

    await usuario.save();

    res.json({
      ok: true,
      mensaje: 'Perfil actualizado exitosamente',
      usuario: usuario.toJSON(),
    });
  } catch (error) {
    next(error);
  }
}
