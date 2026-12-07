import { User } from '../models/User.js';
import { generarToken } from '../middlewares/authMiddleware.js';

export async function registerClient(req, res, next) {
  try {
    const {
      nombre,
      email,
      password,
      telefono,
      direccion,
      municipio,
      consentimiento_privacidad = true,
    } = req.body;

    if (!nombre || !email || !password || !telefono || !direccion || !municipio) {
      return res.status(400).json({
        ok: false,
        mensaje:
          'Todos los campos son obligatorios: nombre, email, password, telefono, direccion y municipio',
      });
    }

    if (!consentimiento_privacidad) {
      return res.status(400).json({
        ok: false,
        mensaje: 'Debes aceptar la política de privacidad para registrarte (RNF-08)',
      });
    }

    const existente = await User.findOne({ email: email.toLowerCase().trim() });
    if (existente) {
      return res.status(409).json({
        ok: false,
        mensaje: 'Ya existe una cuenta registrada con este correo electrónico',
      });
    }

    const cliente = await User.create({
      nombre,
      email,
      password,
      telefono,
      direccion,
      municipio: municipio.trim(),
      rol: 'cliente',
      aprobado: true,
      estado_aprobacion: 'Aprobado',
      consentimiento_privacidad: true,
    });

    const token = generarToken(cliente);

    res.status(201).json({
      ok: true,
      mensaje: 'Cliente registrado exitosamente',
      token,
      usuario: cliente,
    });
  } catch (error) {
    next(error);
  }
}

export async function login(req, res, next) {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        ok: false,
        mensaje: 'Ingresa correo electrónico y contraseña',
      });
    }

    const usuario = await User.findOne({ email: email.toLowerCase().trim() }).select('+password');
    if (!usuario) {
      return res.status(401).json({
        ok: false,
        mensaje: 'Credenciales inválidas',
      });
    }

    const passwordValida = await usuario.compararPassword(password);
    if (!passwordValida) {
      return res.status(401).json({
        ok: false,
        mensaje: 'Credenciales inválidas',
      });
    }

    const token = generarToken(usuario);
    const aviso =
      usuario.rol === 'tecnico' && !usuario.aprobado
        ? usuario.estado_aprobacion === 'Rechazado'
          ? 'Tu perfil de técnico fue rechazado por el administrador.'
          : 'Tu perfil está pendiente de aprobación por el administrador. Mientras tanto tu disponibilidad permanece deshabilitada.'
        : null;

    res.json({
      ok: true,
      mensaje: 'Inicio de sesión exitoso',
      aviso,
      token,
      usuario: usuario.toJSON(),
    });
  } catch (error) {
    next(error);
  }
}
