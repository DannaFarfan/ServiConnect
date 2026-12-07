import { clasificarProblema } from '../services/aiClassifierService.js';
import { Service } from '../models/Service.js';
import { User } from '../models/User.js';

function regexExactoInsensible(valor) {
  const escapado = String(valor).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`^${escapado}$`, 'i');
}

export async function classifyProblem(req, res) {
  try {
    const { descripcion_problema, municipio, simular_fallo = false } = req.body;

    const resultado = await clasificarProblema(descripcion_problema, {
      simularFallo: Boolean(simular_fallo),
    });

    const servicio = await Service.findOne({
      nombre: regexExactoInsensible(resultado.categoria_recomendada),
      activo: true,
    });

    let tecnicos_disponibles = [];
    if (municipio && servicio) {
      tecnicos_disponibles = await User.find({
        rol: 'tecnico',
        especialidad: regexExactoInsensible(servicio.nombre),
        zonas_cobertura: regexExactoInsensible(municipio),
        aprobado: true,
        disponible: true,
      }).sort({ calificacion_promedio: -1 });
    }

    res.json({
      ok: true,
      categoria_ia: servicio ? servicio.nombre : resultado.categoria_recomendada,
      servicio_id: servicio ? servicio._id : null,
      confianza: resultado.confianza,
      palabras_clave: resultado.palabras_clave,
      nota: resultado.nota,
      tiempo_respuesta_ms: resultado.tiempo_respuesta_ms,
      tecnicos_disponibles,
    });
  } catch (error) {
    const status = error.statusCode || 503;
    res.status(status).json({
      ok: false,
      fallback_manual: status >= 500,
      categoria_ia: null,
      mensaje:
        error.message ||
        'No fue posible obtener recomendación de IA. Puedes seleccionar la categoría manualmente.',
    });
  }
}
