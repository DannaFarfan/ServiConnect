import { env } from '../config/env.js';

export function normalizarTexto(texto = '') {
  return String(texto)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

const KEYWORDS_POR_CATEGORIA = {
  Electricidad: [
    { termino: 'cortocircuito', peso: 4 },
    { termino: 'corto circuito', peso: 4 },
    { termino: 'electricidad', peso: 4 },
    { termino: 'electrico', peso: 4 },
    { termino: 'electrica', peso: 4 },
    { termino: 'tomacorriente', peso: 3.5 },
    { termino: 'enchufe', peso: 3 },
    { termino: 'breaker', peso: 3.5 },
    { termino: 'tacos', peso: 3 },
    { termino: 'interruptor', peso: 3 },
    { termino: 'cable', peso: 2.5 },
    { termino: 'cableado', peso: 3 },
    { termino: 'lampara', peso: 2.5 },
    { termino: 'bombillo', peso: 2.5 },
    { termino: 'luz', peso: 2 },
    { termino: 'luces', peso: 2 },
    { termino: 'chispa', peso: 3.5 },
    { termino: 'voltaje', peso: 3 },
    { termino: 'apagon', peso: 3 },
    { termino: 'tablero electrico', peso: 4 },
    { termino: 'ducha electrica', peso: 3.5 },
  ],
  'Plomería': [
    { termino: 'plomeria', peso: 4 },
    { termino: 'tuberia', peso: 4 },
    { termino: 'tubo', peso: 3 },
    { termino: 'fuga', peso: 3.5 },
    { termino: 'gotera', peso: 3.5 },
    { termino: 'gotea', peso: 3.5 },
    { termino: 'goteando', peso: 3.5 },
    { termino: 'llave', peso: 2.5 },
    { termino: 'grifo', peso: 3.5 },
    { termino: 'lavamanos', peso: 3.5 },
    { termino: 'lavaplatos', peso: 3.5 },
    { termino: 'inodoro', peso: 3.5 },
    { termino: 'sanitario', peso: 3.5 },
    { termino: 'bano', peso: 2 },
    { termino: 'desague', peso: 3.5 },
    { termino: 'sifon', peso: 3.5 },
    { termino: 'agua', peso: 2 },
    { termino: 'inundacion', peso: 3.5 },
    { termino: 'tapado', peso: 2.5 },
    { termino: 'humedad', peso: 2 },
    { termino: 'cisterna', peso: 3 },
    { termino: 'registro de agua', peso: 4 },
  ],
  Mantenimiento: [
    { termino: 'mantenimiento', peso: 4 },
    { termino: 'pintura', peso: 3.5 },
    { termino: 'pintar', peso: 3.5 },
    { termino: 'pared', peso: 2.5 },
    { termino: 'techo', peso: 2.5 },
    { termino: 'puerta', peso: 3 },
    { termino: 'bisagra', peso: 3.5 },
    { termino: 'chapa', peso: 3 },
    { termino: 'cerradura', peso: 3 },
    { termino: 'ventana', peso: 3 },
    { termino: 'mueble', peso: 3 },
    { termino: 'armar', peso: 2.5 },
    { termino: 'instalar', peso: 2 },
    { termino: 'repisa', peso: 3 },
    { termino: 'resanar', peso: 3.5 },
    { termino: 'grieta', peso: 3 },
    { termino: 'piso', peso: 2.5 },
    { termino: 'baldosa', peso: 3 },
    { termino: 'ceramica', peso: 3 },
    { termino: 'drywall', peso: 3.5 },
    { termino: 'reparacion general', peso: 4 },
    { termino: 'locativo', peso: 3.5 },
  ],
};

async function ejecutarClasificacion(descripcion, { simularFallo = false } = {}) {
  if (simularFallo) {
    throw new Error('Servicio de IA temporalmente no disponible');
  }

  const texto = normalizarTexto(descripcion);
  if (!texto || texto.length < 3) {
    throw Object.assign(new Error('Describe el problema con al menos 3 caracteres'), {
      statusCode: 400,
    });
  }

  const puntajes = {};
  const coincidencias = {};

  for (const [categoria, lista] of Object.entries(KEYWORDS_POR_CATEGORIA)) {
    let score = 0;
    const hits = [];
    for (const { termino, peso } of lista) {
      if (texto.includes(termino)) {
        score += peso;
        hits.push(termino);
      }
    }
    puntajes[categoria] = score;
    coincidencias[categoria] = hits;
  }

  const ordenadas = Object.entries(puntajes).sort((a, b) => b[1] - a[1]);
  const [mejorCategoria, mejorPuntaje] = ordenadas[0];
  const totalPuntaje = Object.values(puntajes).reduce((acc, v) => acc + v, 0);

  if (mejorPuntaje === 0) {
    return {
      categoria_recomendada: 'Mantenimiento',
      confianza: 0.45,
      palabras_clave: [],
      nota: 'No se detectaron términos específicos de electricidad o plomería; se sugiere Mantenimiento General.',
    };
  }

  const confianza = Number(Math.min(0.99, Math.max(0.55, mejorPuntaje / totalPuntaje)).toFixed(2));
  return {
    categoria_recomendada: mejorCategoria,
    confianza,
    palabras_clave: coincidencias[mejorCategoria],
    nota: `Clasificado automáticamente como ${mejorCategoria}`,
  };
}

/**
 * Clasifica la descripción respetando el timeout máximo de 2.5s (RNF-02 / RF-23).
 */
export async function clasificarProblema(descripcion, opciones = {}) {
  const inicio = Date.now();
  const timeoutPromise = new Promise((_, reject) => {
    setTimeout(() => {
      reject(
        Object.assign(new Error('Tiempo de espera de IA excedido (2.5s). Usa selección manual.'), {
          statusCode: 503,
          fallbackManual: true,
        })
      );
    }, env.aiTimeoutMs);
  });

  const resultado = await Promise.race([
    ejecutarClasificacion(descripcion, opciones),
    timeoutPromise,
  ]);

  return {
    ...resultado,
    tiempo_respuesta_ms: Date.now() - inicio,
  };
}
