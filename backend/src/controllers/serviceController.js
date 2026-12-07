import { Service } from '../models/Service.js';

export async function listServices(req, res, next) {
  try {
    const incluirInactivos = req.query.incluirInactivos === 'true';
    const filtro = incluirInactivos ? {} : { activo: true };

    const servicios = await Service.find(filtro).sort({ nombre: 1 });
    res.json({
      ok: true,
      total: servicios.length,
      servicios,
    });
  } catch (error) {
    next(error);
  }
}

export async function createService(req, res, next) {
  try {
    const { nombre, descripcion, tarifa_base_referencia = 50000, icono = 'wrench' } = req.body;

    if (!nombre || !descripcion) {
      return res.status(400).json({
        ok: false,
        mensaje: 'El nombre y la descripción del servicio son obligatorios',
      });
    }

    const servicio = await Service.create({
      nombre: nombre.trim(),
      descripcion: descripcion.trim(),
      tarifa_base_referencia: Number(tarifa_base_referencia),
      icono,
      activo: true,
    });

    res.status(201).json({
      ok: true,
      mensaje: 'Categoría de servicio creada exitosamente',
      servicio,
    });
  } catch (error) {
    next(error);
  }
}

export async function updateService(req, res, next) {
  try {
    const { id } = req.params;
    const { nombre, descripcion, tarifa_base_referencia, icono, activo } = req.body;

    const servicio = await Service.findById(id);
    if (!servicio) {
      return res.status(404).json({
        ok: false,
        mensaje: 'Categoría de servicio no encontrada',
      });
    }

    if (nombre !== undefined) servicio.nombre = nombre.trim();
    if (descripcion !== undefined) servicio.descripcion = descripcion.trim();
    if (tarifa_base_referencia !== undefined) {
      servicio.tarifa_base_referencia = Number(tarifa_base_referencia);
    }
    if (icono !== undefined) servicio.icono = icono;
    if (typeof activo === 'boolean') servicio.activo = activo;

    await servicio.save();

    res.json({
      ok: true,
      mensaje: servicio.activo
        ? 'Categoría actualizada exitosamente'
        : 'Categoría desactivada (el historial de solicitudes se conserva intacto)',
      servicio,
    });
  } catch (error) {
    next(error);
  }
}

export async function deleteService(req, res, next) {
  try {
    const servicio = await Service.findById(req.params.id);
    if (!servicio) {
      return res.status(404).json({
        ok: false,
        mensaje: 'Categoría de servicio no encontrada',
      });
    }

    servicio.activo = false;
    await servicio.save();

    res.json({
      ok: true,
      mensaje: 'Categoría desactivada correctamente (borrado lógico conservando historial - HU-23)',
      servicio,
    });
  } catch (error) {
    next(error);
  }
}
