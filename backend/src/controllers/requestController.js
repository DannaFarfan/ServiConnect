import { Request } from '../models/Request.js';
import { Service } from '../models/Service.js';
import { User } from '../models/User.js';
import { getGlobalConfig } from '../models/AppConfig.js';

function regexExactoInsensible(valor) {
  const escapado = String(valor).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`^${escapado}$`, 'i');
}

function tecnicoCubreMunicipio(tecnico, municipio) {
  const objetivo = String(municipio || '').trim().toLowerCase();
  return (tecnico.zonas_cobertura || []).some(
    (z) => String(z).trim().toLowerCase() === objetivo
  );
}

export async function createRequest(req, res, next) {
  try {
    const {
      servicio_id,
      categoria_final,
      categoria_ia = null,
      descripcion_problema,
      direccion_servicio,
      municipio_servicio,
      fecha_servicio,
    } = req.body;

    if (
      (!servicio_id && !categoria_final) ||
      !descripcion_problema ||
      !direccion_servicio ||
      !municipio_servicio ||
      !fecha_servicio
    ) {
      return res.status(400).json({
        ok: false,
        mensaje:
          'Campos obligatorios: servicio_id (o categoria_final), descripcion_problema, direccion_servicio, municipio_servicio y fecha_servicio',
      });
    }

    // Buscar categoría activa (HU-23)
    const servicio = servicio_id
      ? await Service.findById(servicio_id)
      : await Service.findOne({ nombre: regexExactoInsensible(categoria_final) });

    if (!servicio) {
      return res.status(404).json({
        ok: false,
        mensaje: 'La categoría de servicio seleccionada no existe',
      });
    }

    if (!servicio.activo) {
      return res.status(400).json({
        ok: false,
        mensaje: 'Esta categoría de servicio está desactivada y no acepta nuevas solicitudes',
      });
    }

    // RN-11 y RF-24: validar que exista al menos un técnico aprobado y disponible en ese municipio
    const municipioLimpio = String(municipio_servicio).trim();
    const tecnicosDisponibles = await User.countDocuments({
      rol: 'tecnico',
      especialidad: regexExactoInsensible(servicio.nombre),
      zonas_cobertura: regexExactoInsensible(municipioLimpio),
      aprobado: true,
      disponible: true,
    });

    if (tecnicosDisponibles === 0) {
      return res.status(400).json({
        ok: false,
        sin_cobertura: true,
        mensaje: `Actualmente no hay cobertura: no existen técnicos aprobados y disponibles de ${servicio.nombre} en ${municipioLimpio} (RN-11).`,
      });
    }

    const fecha = new Date(fecha_servicio);
    if (Number.isNaN(fecha.getTime())) {
      return res.status(400).json({
        ok: false,
        mensaje: 'La fecha_servicio proporcionada no es válida (usa formato ISO, ej: 2026-12-10T10:00:00Z)',
      });
    }

    const solicitud = await Request.create({
      cliente_id: req.user._id,
      tecnico_id: null,
      servicio_id: servicio._id,
      descripcion_problema: descripcion_problema.trim(),
      categoria_ia: categoria_ia || null,
      categoria_final: servicio.nombre,
      direccion_servicio: direccion_servicio.trim(),
      municipio_servicio: municipioLimpio,
      fecha_servicio: fecha,
      estado: 'Pendiente',
      historial_estados: [
        {
          estado: 'Pendiente',
          fecha: new Date(),
          nota: 'Solicitud creada por el cliente',
        },
      ],
    });

    const poblada = await Request.findById(solicitud._id)
      .populate('cliente_id', 'nombre email telefono')
      .populate('servicio_id', 'nombre descripcion tarifa_base_referencia icono');

    res.status(201).json({
      ok: true,
      mensaje: 'Solicitud creada exitosamente en estado Pendiente',
      tecnicos_disponibles_en_zona: tecnicosDisponibles,
      solicitud: poblada,
    });
  } catch (error) {
    next(error);
  }
}

export async function listRequests(req, res, next) {
  try {
    const { estado, municipio, categoria, vista, historial } = req.query;
    let filtro = {};

    if (req.user.rol === 'cliente') {
      filtro.cliente_id = req.user._id;
      if (historial === 'true') {
        filtro.estado = 'Finalizada';
      } else if (estado) {
        filtro.estado = estado;
      }
    } else if (req.user.rol === 'tecnico') {
      if (!req.user.aprobado) {
        return res.json({
          ok: true,
          aviso: 'Tu perfil está pendiente de aprobación; aún no puedes recibir solicitudes.',
          total: 0,
          solicitudes: [],
        });
      }

      const zonasRegex = (req.user.zonas_cobertura || []).map((z) => regexExactoInsensible(z));
      const filtroBandeja = {
        estado: 'Pendiente',
        tecnico_id: null,
        categoria_final: regexExactoInsensible(req.user.especialidad || ''),
        municipio_servicio: { $in: zonasRegex },
        rechazada_por: { $ne: req.user._id },
      };
      const filtroAsignadas = {
        tecnico_id: req.user._id,
      };

      if (vista === 'bandeja') {
        filtro = filtroBandeja;
      } else if (vista === 'asignadas') {
        filtro = filtroAsignadas;
        if (estado) filtro.estado = estado;
      } else if (estado === 'Pendiente') {
        filtro = filtroBandeja;
      } else if (estado) {
        filtro = { ...filtroAsignadas, estado };
      } else {
        filtro = { $or: [filtroBandeja, filtroAsignadas] };
      }
    } else if (req.user.rol === 'admin') {
      if (estado) filtro.estado = estado;
      if (municipio) filtro.municipio_servicio = regexExactoInsensible(municipio);
      if (categoria) filtro.categoria_final = regexExactoInsensible(categoria);
    }

    const solicitudes = await Request.find(filtro)
      .populate('cliente_id', 'nombre email telefono direccion municipio')
      .populate('tecnico_id', 'nombre email telefono especialidad tarifa_base calificacion_promedio')
      .populate('servicio_id', 'nombre descripcion tarifa_base_referencia icono')
      .sort({ createdAt: -1 });

    res.json({
      ok: true,
      total: solicitudes.length,
      solicitudes,
    });
  } catch (error) {
    next(error);
  }
}

export async function getRequestById(req, res, next) {
  try {
    const solicitud = await Request.findById(req.params.id)
      .populate('cliente_id', 'nombre email telefono direccion municipio')
      .populate('tecnico_id', 'nombre email telefono especialidad tarifa_base calificacion_promedio')
      .populate('servicio_id', 'nombre descripcion tarifa_base_referencia icono');

    if (!solicitud) {
      return res.status(404).json({ ok: false, mensaje: 'Solicitud no encontrada' });
    }

    const esAdmin = req.user.rol === 'admin';
    const esPropietario =
      req.user.rol === 'cliente' && String(solicitud.cliente_id._id) === String(req.user._id);
    const esTecnicoAsignado =
      req.user.rol === 'tecnico' &&
      solicitud.tecnico_id &&
      String(solicitud.tecnico_id._id) === String(req.user._id);
    const esTecnicoElegible =
      req.user.rol === 'tecnico' &&
      req.user.aprobado &&
      solicitud.estado === 'Pendiente' &&
      String(solicitud.categoria_final).toLowerCase() ===
        String(req.user.especialidad || '').toLowerCase() &&
      tecnicoCubreMunicipio(req.user, solicitud.municipio_servicio);

    if (!esAdmin && !esPropietario && !esTecnicoAsignado && !esTecnicoElegible) {
      return res.status(403).json({
        ok: false,
        mensaje: 'No tienes permiso para ver esta solicitud',
      });
    }

    res.json({
      ok: true,
      solicitud,
    });
  } catch (error) {
    next(error);
  }
}

export async function updateRequestStatus(req, res, next) {
  try {
    const { id } = req.params;
    const { estado: nuevoEstado, aceptar_cargo = false, nota = '' } = req.body;

    const estadosPermitidos = ['Aceptada', 'En Proceso', 'Finalizada', 'Cancelada'];
    if (!estadosPermitidos.includes(nuevoEstado)) {
      return res.status(400).json({
        ok: false,
        mensaje: `Estado destino inválido. Usa uno de: ${estadosPermitidos.join(', ')}`,
      });
    }

    const solicitud = await Request.findById(id)
      .populate('servicio_id', 'nombre tarifa_base_referencia')
      .populate('tecnico_id', 'nombre tarifa_base');

    if (!solicitud) {
      return res.status(404).json({ ok: false, mensaje: 'Solicitud no encontrada' });
    }

    // RN-03: Estados terminales
    if (['Finalizada', 'Cancelada'].includes(solicitud.estado)) {
      return res.status(400).json({
        ok: false,
        mensaje: `La solicitud ya se encuentra en estado terminal '${solicitud.estado}' y no puede modificarse`,
      });
    }

    // --- CASO 1: CLIENTE CANCELA (RN-05, RF-15, HU-15) ---
    if (nuevoEstado === 'Cancelada') {
      if (req.user.rol !== 'cliente' || String(solicitud.cliente_id) !== String(req.user._id)) {
        return res.status(403).json({
          ok: false,
          mensaje: 'Solo el cliente propietario puede cancelar esta solicitud',
        });
      }

      if (solicitud.estado === 'En Proceso') {
        return res.status(400).json({
          ok: false,
          mensaje: 'El servicio ya inició (En Proceso) y no está permitido cancelarlo desde la plataforma (RN-05).',
        });
      }

      if (solicitud.estado === 'Pendiente') {
        solicitud.estado = 'Cancelada';
        solicitud.cargo_cancelacion = 0;
        solicitud.historial_estados.push({
          estado: 'Cancelada',
          fecha: new Date(),
          nota: nota || 'Cancelada por el cliente sin cargo (estado Pendiente)',
        });
        await solicitud.save();

        return res.json({
          ok: true,
          mensaje: 'Solicitud cancelada sin cargo',
          cargo_cancelacion: 0,
          solicitud,
        });
      }

      if (solicitud.estado === 'Aceptada') {
        const config = await getGlobalConfig();
        const porcentaje = config.porcentaje_cargo_cancelacion;
        const tarifaBase =
          solicitud.tecnico_id?.tarifa_base ??
          solicitud.servicio_id?.tarifa_base_referencia ??
          50000;
        const cargoCalculado = Math.round((tarifaBase * porcentaje) / 100);

        if (!aceptar_cargo) {
          return res.status(409).json({
            ok: false,
            requiere_confirmacion: true,
            mensaje: `Cancelar una solicitud Aceptada genera un cargo del ${porcentaje}% sobre la tarifa base ($${tarifaBase}). Envía aceptar_cargo: true para confirmar.`,
            porcentaje_cargo: porcentaje,
            tarifa_base: tarifaBase,
            cargo_cancelacion: cargoCalculado,
          });
        }

        solicitud.estado = 'Cancelada';
        solicitud.cargo_cancelacion = cargoCalculado;
        solicitud.historial_estados.push({
          estado: 'Cancelada',
          fecha: new Date(),
          nota:
            nota ||
            `Cancelada por el cliente en estado Aceptada con cargo aceptado de $${cargoCalculado} (${porcentaje}%)`,
        });
        await solicitud.save();

        return res.json({
          ok: true,
          mensaje: 'Solicitud cancelada. El cargo por cancelación quedó registrado.',
          cargo_cancelacion: cargoCalculado,
          solicitud,
        });
      }
    }

    // --- CASO 2: TÉCNICO ACEPTA / INICIA / FINALIZA ---
    if (req.user.rol !== 'tecnico') {
      return res.status(403).json({
        ok: false,
        mensaje: `Solo un técnico puede cambiar el estado a '${nuevoEstado}'`,
      });
    }

    if (!req.user.aprobado) {
      return res.status(403).json({
        ok: false,
        mensaje: 'Tu perfil de técnico aún no está aprobado para gestionar solicitudes',
      });
    }

    // 2A: Pendiente -> Aceptada (RN-01 unicidad atómica, RN-02 especialidad, RN-10 cobertura)
    if (nuevoEstado === 'Aceptada') {
      if (solicitud.estado !== 'Pendiente') {
        return res.status(400).json({
          ok: false,
          mensaje: `No se puede aceptar una solicitud en estado '${solicitud.estado}'`,
        });
      }

      if (
        String(solicitud.categoria_final).toLowerCase() !==
        String(req.user.especialidad || '').toLowerCase()
      ) {
        return res.status(403).json({
          ok: false,
          mensaje: 'Solo puedes aceptar solicitudes de tu especialidad aprobada (RN-02)',
        });
      }

      if (!tecnicoCubreMunicipio(req.user, solicitud.municipio_servicio)) {
        return res.status(403).json({
          ok: false,
          mensaje: `El municipio '${solicitud.municipio_servicio}' no está en tus zonas de cobertura (RN-10)`,
        });
      }

      // Operación atómica en MongoDB para garantizar RN-01 (un solo técnico puede aceptarla)
      const actualizada = await Request.findOneAndUpdate(
        { _id: id, estado: 'Pendiente', tecnico_id: null },
        {
          $set: { estado: 'Aceptada', tecnico_id: req.user._id },
          $push: {
            historial_estados: {
              estado: 'Aceptada',
              fecha: new Date(),
              nota: nota || `Aceptada por el técnico ${req.user.nombre}`,
            },
          },
        },
        { new: true }
      )
        .populate('cliente_id', 'nombre email telefono')
        .populate('tecnico_id', 'nombre email telefono especialidad tarifa_base')
        .populate('servicio_id', 'nombre descripcion tarifa_base_referencia');

      if (!actualizada) {
        return res.status(409).json({
          ok: false,
          mensaje: 'Esta solicitud ya fue aceptada por otro técnico o ya no está pendiente (RN-01)',
        });
      }

      return res.json({
        ok: true,
        mensaje: 'Solicitud aceptada y asignada exclusivamente a ti',
        solicitud: actualizada,
      });
    }

    // 2B: Aceptada -> En Proceso | En Proceso -> Finalizada (RN-03, HU-08)
    if (!solicitud.tecnico_id || String(solicitud.tecnico_id._id) !== String(req.user._id)) {
      return res.status(403).json({
        ok: false,
        mensaje: 'Solo el técnico asignado puede actualizar el avance de esta solicitud',
      });
    }

    const transicionesValidas = {
      Aceptada: 'En Proceso',
      'En Proceso': 'Finalizada',
    };

    if (transicionesValidas[solicitud.estado] !== nuevoEstado) {
      return res.status(400).json({
        ok: false,
        mensaje: `Transición inválida: no se puede pasar de '${solicitud.estado}' a '${nuevoEstado}' (RN-03)`,
      });
    }

    solicitud.estado = nuevoEstado;
    solicitud.historial_estados.push({
      estado: nuevoEstado,
      fecha: new Date(),
      nota:
        nota ||
        (nuevoEstado === 'En Proceso'
          ? 'Servicio iniciado por el técnico'
          : 'Servicio finalizado por el técnico'),
    });
    await solicitud.save();

    res.json({
      ok: true,
      mensaje: `Solicitud actualizada a '${nuevoEstado}'`,
      solicitud,
    });
  } catch (error) {
    next(error);
  }
}

export async function rejectRequest(req, res, next) {
  try {
    const { id } = req.params;

    if (!req.user.aprobado) {
      return res.status(403).json({
        ok: false,
        mensaje: 'Tu perfil de técnico aún no está aprobado',
      });
    }

    const solicitud = await Request.findById(id);
    if (!solicitud) {
      return res.status(404).json({ ok: false, mensaje: 'Solicitud no encontrada' });
    }

    if (solicitud.estado !== 'Pendiente') {
      return res.status(400).json({
        ok: false,
        mensaje: 'Solo se pueden rechazar solicitudes en estado Pendiente',
      });
    }

    if (
      String(solicitud.categoria_final).toLowerCase() !==
      String(req.user.especialidad || '').toLowerCase()
    ) {
      return res.status(403).json({
        ok: false,
        mensaje: 'Esta solicitud no pertenece a tu especialidad',
      });
    }

    await Request.findByIdAndUpdate(id, {
      $addToSet: { rechazada_por: req.user._id },
    });

    res.json({
      ok: true,
      mensaje:
        'Solicitud rechazada. Se retiró de tu bandeja y continúa Pendiente para otros técnicos (RN-06).',
    });
  } catch (error) {
    next(error);
  }
}

export async function reviewRequest(req, res, next) {
  try {
    const { id } = req.params;
    const { calificacion, comentario = '' } = req.body;

    const puntaje = Number(calificacion);
    if (!Number.isInteger(puntaje) || puntaje < 1 || puntaje > 5) {
      return res.status(400).json({
        ok: false,
        mensaje: 'La calificación debe ser un número entero entre 1 y 5',
      });
    }

    const solicitud = await Request.findById(id);
    if (!solicitud) {
      return res.status(404).json({ ok: false, mensaje: 'Solicitud no encontrada' });
    }

    if (String(solicitud.cliente_id) !== String(req.user._id)) {
      return res.status(403).json({
        ok: false,
        mensaje: 'Solo el cliente propietario puede calificar esta solicitud',
      });
    }

    // RN-07: solo en estado Finalizada y una única vez
    if (solicitud.estado !== 'Finalizada') {
      return res.status(400).json({
        ok: false,
        mensaje: 'Solo se pueden calificar solicitudes en estado Finalizada (RN-07)',
      });
    }

    if (solicitud.calificacion !== null) {
      return res.status(409).json({
        ok: false,
        mensaje: 'Esta solicitud ya fue calificada anteriormente (RN-07)',
      });
    }

    solicitud.calificacion = puntaje;
    solicitud.comentario = String(comentario).trim();
    await solicitud.save();

    // RN-04: recalcular de inmediato el promedio de estrellas del técnico
    const stats = await Request.aggregate([
      {
        $match: {
          tecnico_id: solicitud.tecnico_id,
          calificacion: { $ne: null },
        },
      },
      {
        $group: {
          _id: '$tecnico_id',
          promedio: { $avg: '$calificacion' },
          total: { $sum: 1 },
        },
      },
    ]);

    let calificacionPromedio = puntaje;
    let totalResenas = 1;
    if (stats.length > 0) {
      calificacionPromedio = Number(stats[0].promedio.toFixed(2));
      totalResenas = stats[0].total;
    }

    await User.findByIdAndUpdate(solicitud.tecnico_id, {
      $set: {
        calificacion_promedio: calificacionPromedio,
        total_resenas: totalResenas,
      },
    });

    res.status(201).json({
      ok: true,
      mensaje: 'Reseña registrada y promedio del técnico actualizado',
      solicitud,
      tecnico_reputacion: {
        calificacion_promedio: calificacionPromedio,
        total_resenas: totalResenas,
      },
    });
  } catch (error) {
    next(error);
  }
}
