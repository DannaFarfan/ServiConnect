import { User } from '../models/User.js';
import { Request } from '../models/Request.js';
import { Service } from '../models/Service.js';
import { getGlobalConfig } from '../models/AppConfig.js';

export async function getDashboard(_req, res, next) {
  try {
    const [
      totalClientes,
      totalTecnicos,
      tecnicosAprobados,
      tecnicosDisponibles,
      tecnicosPendientes,
      totalServiciosActivos,
      porEstadoRaw,
      porCategoriaRaw,
      solicitudesPorMunicipioRaw,
      tecnicosPorMunicipioRaw,
      config,
    ] = await Promise.all([
      User.countDocuments({ rol: 'cliente' }),
      User.countDocuments({ rol: 'tecnico' }),
      User.countDocuments({ rol: 'tecnico', aprobado: true }),
      User.countDocuments({ rol: 'tecnico', aprobado: true, disponible: true }),
      User.countDocuments({ rol: 'tecnico', estado_aprobacion: 'Pendiente' }),
      Service.countDocuments({ activo: true }),
      Request.aggregate([{ $group: { _id: '$estado', total: { $sum: 1 } } }]),
      Request.aggregate([
        { $group: { _id: '$categoria_final', total: { $sum: 1 } } },
        { $sort: { total: -1 } },
      ]),
      Request.aggregate([
        { $group: { _id: '$municipio_servicio', total_solicitudes: { $sum: 1 } } },
        { $sort: { total_solicitudes: -1 } },
      ]),
      User.aggregate([
        { $match: { rol: 'tecnico', aprobado: true, disponible: true } },
        { $unwind: '$zonas_cobertura' },
        { $group: { _id: '$zonas_cobertura', tecnicos_disponibles: { $sum: 1 } } },
      ]),
      getGlobalConfig(),
    ]);

    const solicitudesPorEstado = {
      Pendiente: 0,
      Aceptada: 0,
      'En Proceso': 0,
      Finalizada: 0,
      Cancelada: 0,
    };
    for (const item of porEstadoRaw) {
      solicitudesPorEstado[item._id] = item.total;
    }

    // Combinar solicitudes y técnicos disponibles por municipio (HU-22)
    const mapaMunicipios = new Map();
    for (const item of solicitudesPorMunicipioRaw) {
      mapaMunicipios.set(item._id, {
        municipio: item._id,
        total_solicitudes: item.total_solicitudes,
        tecnicos_disponibles: 0,
      });
    }
    for (const item of tecnicosPorMunicipioRaw) {
      const actual = mapaMunicipios.get(item._id) || {
        municipio: item._id,
        total_solicitudes: 0,
        tecnicos_disponibles: 0,
      };
      actual.tecnicos_disponibles = item.tecnicos_disponibles;
      mapaMunicipios.set(item._id, actual);
    }

    res.json({
      ok: true,
      resumen: {
        clientes: totalClientes,
        tecnicos: {
          total: totalTecnicos,
          aprobados: tecnicosAprobados,
          disponibles: tecnicosDisponibles,
          pendientes_aprobacion: tecnicosPendientes,
        },
        servicios_activos: totalServiciosActivos,
        total_solicitudes: Object.values(solicitudesPorEstado).reduce((a, b) => a + b, 0),
      },
      solicitudes_por_estado: solicitudesPorEstado,
      solicitudes_por_categoria: porCategoriaRaw.map((c) => ({
        categoria: c._id,
        total: c.total,
      })),
      por_municipio: Array.from(mapaMunicipios.values()).sort(
        (a, b) => b.total_solicitudes - a.total_solicitudes
      ),
      configuracion: {
        porcentaje_cargo_cancelacion: config.porcentaje_cargo_cancelacion,
      },
    });
  } catch (error) {
    next(error);
  }
}

export async function updateConfig(req, res, next) {
  try {
    const { porcentaje_cargo_cancelacion } = req.body;
    const valor = Number(porcentaje_cargo_cancelacion);

    if (Number.isNaN(valor) || valor < 0 || valor > 100) {
      return res.status(400).json({
        ok: false,
        mensaje: 'porcentaje_cargo_cancelacion debe ser un número entre 0 y 100',
      });
    }

    const config = await getGlobalConfig();
    config.porcentaje_cargo_cancelacion = valor;
    await config.save();

    res.json({
      ok: true,
      mensaje: 'Configuración de cargo por cancelación actualizada',
      configuracion: {
        porcentaje_cargo_cancelacion: config.porcentaje_cargo_cancelacion,
      },
    });
  } catch (error) {
    next(error);
  }
}
