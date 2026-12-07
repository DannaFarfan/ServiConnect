import { User } from '../models/User.js';
import { Service } from '../models/Service.js';
import { generarToken } from '../middlewares/authMiddleware.js';

function limpiarZonas(zonas) {
  if (!Array.isArray(zonas)) return [];
  return [...new Set(zonas.map((z) => String(z).trim()).filter(Boolean))];
}

function regexExactoInsensible(valor) {
  const escapado = String(valor).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`^${escapado}$`, 'i');
}

export async function registerTechnician(req, res, next) {
  try {
    const {
      nombre,
      email,
      password,
      telefono,
      direccion = '',
      municipio = '',
      especialidad,
      experiencia = '',
      descripcion = '',
      tarifa_base,
      zonas_cobertura,
      consentimiento_privacidad = true,
    } = req.body;

    const zonasLimpias = limpiarZonas(zonas_cobertura);

    if (
      !nombre ||
      !email ||
      !password ||
      !telefono ||
      !especialidad ||
      tarifa_base === undefined ||
      zonasLimpias.length === 0
    ) {
      return res.status(400).json({
        ok: false,
        mensaje:
          'Campos obligatorios para técnico: nombre, email, password, telefono, especialidad, tarifa_base y al menos un municipio en zonas_cobertura',
      });
    }

    if (!consentimiento_privacidad) {
      return res.status(400).json({
        ok: false,
        mensaje: 'Debes aceptar la política de privacidad para registrarte (RNF-08)',
      });
    }

    const servicioValido = await Service.findOne({
      nombre: regexExactoInsensible(especialidad),
      activo: true,
    });
    if (!servicioValido) {
      return res.status(400).json({
        ok: false,
        mensaje: `La especialidad '${especialidad}' no corresponde a una categoría de servicio activa`,
      });
    }

    const existente = await User.findOne({ email: email.toLowerCase().trim() });
    if (existente) {
      return res.status(409).json({
        ok: false,
        mensaje: 'Ya existe una cuenta registrada con este correo electrónico',
      });
    }

    const tecnico = await User.create({
      nombre,
      email,
      password,
      telefono,
      direccion,
      municipio: municipio || zonasLimpias[0],
      rol: 'tecnico',
      especialidad: servicioValido.nombre,
      experiencia,
      descripcion,
      tarifa_base: Number(tarifa_base),
      zonas_cobertura: zonasLimpias,
      disponible: false,
      aprobado: false,
      estado_aprobacion: 'Pendiente',
      consentimiento_privacidad: true,
    });

    const token = generarToken(tecnico);

    res.status(201).json({
      ok: true,
      mensaje: 'Técnico registrado. Tu perfil queda en estado Pendiente hasta aprobación del administrador.',
      token,
      tecnico,
    });
  } catch (error) {
    next(error);
  }
}

export async function approveTechnician(req, res, next) {
  try {
    const { id } = req.params;
    const { aprobado } = req.body;

    if (typeof aprobado !== 'boolean') {
      return res.status(400).json({
        ok: false,
        mensaje: "Debes enviar el campo booleano 'aprobado' (true para aprobar, false para rechazar)",
      });
    }

    const tecnico = await User.findOne({ _id: id, rol: 'tecnico' });
    if (!tecnico) {
      return res.status(404).json({
        ok: false,
        mensaje: 'Técnico no encontrado',
      });
    }

    tecnico.aprobado = aprobado;
    tecnico.estado_aprobacion = aprobado ? 'Aprobado' : 'Rechazado';
    if (!aprobado) {
      tecnico.disponible = false;
    }

    await tecnico.save();

    res.json({
      ok: true,
      mensaje: aprobado
        ? 'Perfil del técnico aprobado exitosamente'
        : 'Perfil del técnico rechazado',
      tecnico,
    });
  } catch (error) {
    next(error);
  }
}

export async function updateAvailability(req, res, next) {
  try {
    const { id } = req.params;

    if (String(req.user._id) !== String(id)) {
      return res.status(403).json({
        ok: false,
        mensaje: 'Solo puedes modificar tu propia disponibilidad',
      });
    }

    if (!req.user.aprobado) {
      return res.status(403).json({
        ok: false,
        mensaje: 'No puedes activar disponibilidad mientras tu perfil esté pendiente o rechazado (HU-20)',
      });
    }

    const nuevoEstado =
      typeof req.body.disponible === 'boolean' ? req.body.disponible : !req.user.disponible;

    req.user.disponible = nuevoEstado;
    await req.user.save();

    res.json({
      ok: true,
      mensaje: nuevoEstado
        ? 'Ahora estás Disponible para recibir solicitudes'
        : 'Ahora estás marcado como No Disponible',
      disponible: req.user.disponible,
      tecnico: req.user,
    });
  } catch (error) {
    next(error);
  }
}

export async function listTechnicians(req, res, next) {
  try {
    const { especialidad, municipio, aprobado, estado_aprobacion } = req.query;
    const filtro = { rol: 'tecnico' };

    if (req.user.rol === 'admin') {
      if (aprobado !== undefined) {
        filtro.aprobado = aprobado === 'true';
      }
      if (estado_aprobacion) {
        filtro.estado_aprobacion = estado_aprobacion;
      }
    } else {
      // RN-09: clientes solo ven técnicos aprobados y disponibles
      filtro.aprobado = true;
      filtro.disponible = true;
    }

    if (especialidad) {
      filtro.especialidad = regexExactoInsensible(especialidad);
    }

    if (municipio) {
      filtro.zonas_cobertura = regexExactoInsensible(municipio);
    }

    const tecnicos = await User.find(filtro).sort({
      calificacion_promedio: -1,
      total_resenas: -1,
      nombre: 1,
    });

    const resultado = tecnicos.map((t) => {
      const obj = t.toJSON();
      return {
        ...obj,
        etiqueta_calificacion:
          obj.total_resenas === 0
            ? 'Sin calificaciones'
            : `${obj.calificacion_promedio.toFixed(1)} (${obj.total_resenas} reseñas)`,
      };
    });

    res.json({
      ok: true,
      total: resultado.length,
      tecnicos: resultado,
    });
  } catch (error) {
    next(error);
  }
}
