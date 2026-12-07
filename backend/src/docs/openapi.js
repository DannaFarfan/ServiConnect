export const openApiSpec = {
  openapi: '3.0.3',
  info: {
    title: 'ServiConnect API REST',
    version: '1.1.0',
    description:
      'API REST de la plataforma web ServiConnect para gestión de servicios técnicos a domicilio (Electricidad, Plomería y Mantenimiento General), basada en el SRS v1.1 (Node.js + Express + MongoDB + Mongoose + JWT + NLP).',
  },
  servers: [
    {
      url: 'http://localhost:4000',
      description: 'Servidor local de desarrollo',
    },
  ],
  tags: [
    { name: 'Sistema', description: 'Estado de salud del servidor y MongoDB' },
    { name: 'Autenticación', description: 'Registro de clientes e inicio de sesión JWT (RF-01, RF-02)' },
    { name: 'Usuarios', description: 'Consulta y actualización del perfil autenticado (RF-03, RF-24)' },
    { name: 'Técnicos', description: 'Registro, aprobación, disponibilidad y búsqueda de técnicos (RF-05 a RF-10)' },
    { name: 'Servicios', description: 'CRUD del catálogo de categorías de servicios (RF-09, RF-11, HU-23)' },
    { name: 'Inteligencia Artificial', description: 'Clasificador NLP de problemas a domicilio (RF-17 a RF-19, RF-23)' },
    { name: 'Solicitudes', description: 'Ciclo de vida, rechazo, cancelación con cargo y reseñas (RF-12 a RF-16, RF-20, RF-24)' },
    { name: 'Administración', description: 'Dashboard con métricas reales y configuración global (RF-21, RN-05)' },
  ],
  components: {
    securitySchemes: {
      bearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
        description: 'Pega aquí el token JWT obtenido en POST /api/auth/login o POST /api/auth/register',
      },
    },
  },
  paths: {
    '/api/health': {
      get: {
        tags: ['Sistema'],
        summary: 'Verificar estado del servidor y conexión a MongoDB',
        responses: {
          200: { description: 'Servidor y base de datos operativos' },
        },
      },
    },
    '/api/auth/register': {
      post: {
        tags: ['Autenticación'],
        summary: 'Registrar un nuevo cliente (RF-01)',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['nombre', 'email', 'password', 'telefono', 'direccion', 'municipio'],
                properties: {
                  nombre: { type: 'string', example: 'Laura Gómez' },
                  email: { type: 'string', format: 'email', example: 'laura@correo.com' },
                  password: { type: 'string', example: 'Password123' },
                  telefono: { type: 'string', example: '3101234567' },
                  direccion: { type: 'string', example: 'Calle 10 #20-30' },
                  municipio: { type: 'string', example: 'Medellín' },
                  consentimiento_privacidad: { type: 'boolean', example: true },
                },
              },
            },
          },
        },
        responses: {
          201: { description: 'Cliente creado y token JWT emitido' },
          400: { description: 'Datos inválidos o faltantes' },
          409: { description: 'Correo electrónico ya registrado (RN-08)' },
        },
      },
    },
    '/api/auth/login': {
      post: {
        tags: ['Autenticación'],
        summary: 'Iniciar sesión unificado para cliente, técnico o admin (RF-02)',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['email', 'password'],
                properties: {
                  email: { type: 'string', format: 'email', example: 'admin@serviconnect.com' },
                  password: { type: 'string', example: 'Admin123*' },
                },
              },
            },
          },
        },
        responses: {
          200: { description: 'Inicio de sesión exitoso con token JWT (expira en 8h)' },
          401: { description: 'Credenciales inválidas' },
        },
      },
    },
    '/api/users/me': {
      get: {
        tags: ['Usuarios'],
        summary: 'Consultar perfil del usuario autenticado',
        security: [{ bearerAuth: [] }],
        responses: {
          200: { description: 'Datos del perfil actual' },
          401: { description: 'No autenticado' },
        },
      },
      patch: {
        tags: ['Usuarios'],
        summary: 'Actualizar teléfono, dirección, cobertura o contraseña (RF-03, HU-11, HU-21)',
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  nombre: { type: 'string' },
                  telefono: { type: 'string', example: '3009998877' },
                  direccion: { type: 'string', example: 'Cra 45 #12-34' },
                  municipio: { type: 'string', example: 'Envigado' },
                  zonas_cobertura: {
                    type: 'array',
                    items: { type: 'string' },
                    example: ['Medellín', 'Envigado', 'Sabaneta'],
                  },
                  password_actual: { type: 'string' },
                  password_nueva: { type: 'string' },
                },
              },
            },
          },
        },
        responses: {
          200: { description: 'Perfil actualizado correctamente' },
          400: { description: 'Error de validación o contraseña actual incorrecta' },
          403: { description: 'Rol no autorizado' },
        },
      },
    },
    '/api/technicians/register': {
      post: {
        tags: ['Técnicos'],
        summary: 'Registrar un nuevo técnico en estado Pendiente (RF-05, RF-06)',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: [
                  'nombre',
                  'email',
                  'password',
                  'telefono',
                  'especialidad',
                  'tarifa_base',
                  'zonas_cobertura',
                ],
                properties: {
                  nombre: { type: 'string', example: 'Carlos Ruiz' },
                  email: { type: 'string', format: 'email', example: 'carlos.tecnico@correo.com' },
                  password: { type: 'string', example: 'Password123' },
                  telefono: { type: 'string', example: '3209876543' },
                  especialidad: { type: 'string', example: 'Plomería' },
                  experiencia: { type: 'string', example: '6 años' },
                  descripcion: { type: 'string', example: 'Reparación de fugas y tuberías' },
                  tarifa_base: { type: 'number', example: 80000 },
                  zonas_cobertura: {
                    type: 'array',
                    items: { type: 'string' },
                    example: ['Medellín', 'Envigado'],
                  },
                },
              },
            },
          },
        },
        responses: {
          201: { description: 'Técnico registrado en estado Pendiente de aprobación' },
          409: { description: 'Correo ya registrado' },
        },
      },
    },
    '/api/technicians': {
      get: {
        tags: ['Técnicos'],
        summary: 'Listar técnicos filtrables por especialidad y municipio (RF-10, RF-24, RN-09)',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'especialidad', in: 'query', schema: { type: 'string' }, example: 'Plomería' },
          { name: 'municipio', in: 'query', schema: { type: 'string' }, example: 'Medellín' },
          {
            name: 'estado_aprobacion',
            in: 'query',
            description: 'Solo Admin: Pendiente | Aprobado | Rechazado',
            schema: { type: 'string' },
          },
        ],
        responses: {
          200: { description: 'Listado de técnicos con calificación promedio' },
          401: { description: 'No autenticado' },
        },
      },
    },
    '/api/technicians/{id}/approve': {
      patch: {
        tags: ['Técnicos'],
        summary: 'Aprobar o rechazar perfil de técnico — Solo Admin (RF-06, HU-09)',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['aprobado'],
                properties: {
                  aprobado: { type: 'boolean', example: true },
                },
              },
            },
          },
        },
        responses: {
          200: { description: 'Estado de aprobación actualizado' },
          403: { description: 'Requiere rol admin' },
          404: { description: 'Técnico no encontrado' },
        },
      },
    },
    '/api/technicians/{id}/availability': {
      patch: {
        tags: ['Técnicos'],
        summary: 'Alternar disponibilidad del técnico — Solo Técnico aprobado (RF-07, HU-20)',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        requestBody: {
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  disponible: { type: 'boolean', example: true },
                },
              },
            },
          },
        },
        responses: {
          200: { description: 'Disponibilidad actualizada' },
          403: { description: 'Técnico no aprobado o intenta modificar otro perfil' },
        },
      },
    },
    '/api/services': {
      get: {
        tags: ['Servicios'],
        summary: 'Listar categorías de servicios activas — Público (RF-09)',
        parameters: [
          {
            name: 'incluirInactivos',
            in: 'query',
            schema: { type: 'boolean' },
            description: 'Incluir categorías desactivadas',
          },
        ],
        responses: {
          200: { description: 'Catálogo de servicios' },
        },
      },
      post: {
        tags: ['Servicios'],
        summary: 'Crear nueva categoría de servicio — Solo Admin (RF-09)',
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['nombre', 'descripcion'],
                properties: {
                  nombre: { type: 'string', example: 'Cerrajería' },
                  descripcion: { type: 'string', example: 'Apertura y cambio de cerraduras' },
                  tarifa_base_referencia: { type: 'number', example: 65000 },
                  icono: { type: 'string', example: 'key' },
                },
              },
            },
          },
        },
        responses: {
          201: { description: 'Categoría creada' },
          403: { description: 'Requiere rol admin' },
        },
      },
    },
    '/api/services/{id}': {
      patch: {
        tags: ['Servicios'],
        summary: 'Editar o desactivar categoría de servicio — Solo Admin (RF-09, HU-23)',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        requestBody: {
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  nombre: { type: 'string' },
                  descripcion: { type: 'string' },
                  tarifa_base_referencia: { type: 'number' },
                  icono: { type: 'string' },
                  activo: { type: 'boolean' },
                },
              },
            },
          },
        },
        responses: {
          200: { description: 'Categoría actualizada' },
          404: { description: 'Categoría no encontrada' },
        },
      },
      delete: {
        tags: ['Servicios'],
        summary: 'Desactivar (borrado lógico) categoría sin perder historial — Solo Admin (HU-23)',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: {
          200: { description: 'Categoría desactivada conservando historial de solicitudes' },
          404: { description: 'Categoría no encontrada' },
        },
      },
    },
    '/api/ai/classify': {
      post: {
        tags: ['Inteligencia Artificial'],
        summary: 'Clasificar descripción del problema y recomendar categoría — Cliente (RF-17, RF-18, RF-23)',
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['descripcion_problema'],
                properties: {
                  descripcion_problema: {
                    type: 'string',
                    example: 'Gotea la llave del lavamanos del baño',
                  },
                  municipio: { type: 'string', example: 'Medellín' },
                  simular_fallo: { type: 'boolean', example: false },
                },
              },
            },
          },
        },
        responses: {
          200: { description: 'Categoría recomendada y técnicos disponibles en la zona' },
          503: { description: 'IA no disponible: activar selección manual (RF-23)' },
        },
      },
    },
    '/api/requests': {
      post: {
        tags: ['Solicitudes'],
        summary: 'Crear nueva solicitud de servicio — Cliente (RF-12, RF-24, RN-11)',
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: [
                  'categoria_final',
                  'descripcion_problema',
                  'direccion_servicio',
                  'municipio_servicio',
                  'fecha_servicio',
                ],
                properties: {
                  servicio_id: { type: 'string' },
                  categoria_ia: { type: 'string', nullable: true, example: 'Plomería' },
                  categoria_final: { type: 'string', example: 'Plomería' },
                  descripcion_problema: {
                    type: 'string',
                    example: 'Gotea la llave del lavamanos',
                  },
                  direccion_servicio: { type: 'string', example: 'Calle 10 #20-30' },
                  municipio_servicio: { type: 'string', example: 'Medellín' },
                  fecha_servicio: {
                    type: 'string',
                    format: 'date-time',
                    example: '2026-12-15T14:00:00Z',
                  },
                },
              },
            },
          },
        },
        responses: {
          201: { description: 'Solicitud creada en estado Pendiente' },
          400: { description: 'Sin cobertura en el municipio (RN-11) o datos inválidos' },
        },
      },
      get: {
        tags: ['Solicitudes'],
        summary: 'Listar solicitudes según rol autenticado (RF-04, RF-08, RF-24)',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'estado', in: 'query', schema: { type: 'string' } },
          {
            name: 'vista',
            in: 'query',
            description: 'Solo Técnico: bandeja | asignadas',
            schema: { type: 'string' },
          },
          {
            name: 'historial',
            in: 'query',
            description: 'Solo Cliente: true para ver Finalizadas (HU-17)',
            schema: { type: 'boolean' },
          },
        ],
        responses: {
          200: { description: 'Listado de solicitudes filtrado por rol' },
        },
      },
    },
    '/api/requests/{id}': {
      get: {
        tags: ['Solicitudes'],
        summary: 'Consultar detalle e historial cronológico de una solicitud (RF-14)',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: {
          200: { description: 'Detalle de la solicitud' },
          403: { description: 'Sin permiso para consultar esta solicitud' },
          404: { description: 'Solicitud no encontrada' },
        },
      },
    },
    '/api/requests/{id}/status': {
      patch: {
        tags: ['Solicitudes'],
        summary: 'Cambiar estado de solicitud (RN-01, RN-03, RN-05)',
        description:
          'Técnico: Pendiente -> Aceptada -> En Proceso -> Finalizada. Cliente: Pendiente/Aceptada -> Cancelada (en Aceptada requiere aceptar_cargo: true).',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['estado'],
                properties: {
                  estado: {
                    type: 'string',
                    enum: ['Aceptada', 'En Proceso', 'Finalizada', 'Cancelada'],
                  },
                  aceptar_cargo: { type: 'boolean', example: true },
                  nota: { type: 'string' },
                },
              },
            },
          },
        },
        responses: {
          200: { description: 'Estado actualizado correctamente' },
          400: { description: 'Transición inválida o cancelación en En Proceso' },
          409: { description: 'Ya aceptada por otro técnico (RN-01) o falta confirmar cargo (RN-05)' },
        },
      },
    },
    '/api/requests/{id}/reject': {
      post: {
        tags: ['Solicitudes'],
        summary: 'Rechazar solicitud pendiente individualmente — Técnico (RF-20, RN-06)',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: {
          200: { description: 'Solicitud retirada de la bandeja del técnico; sigue Pendiente para otros' },
        },
      },
    },
    '/api/requests/{id}/review': {
      post: {
        tags: ['Solicitudes'],
        summary: 'Calificar (1-5) y reseñar técnico al finalizar — Cliente (RF-16, RN-04, RN-07)',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['calificacion'],
                properties: {
                  calificacion: { type: 'integer', minimum: 1, maximum: 5, example: 5 },
                  comentario: { type: 'string', example: 'Excelente servicio y puntualidad' },
                },
              },
            },
          },
        },
        responses: {
          201: { description: 'Reseña guardada y calificación promedio del técnico recalculada' },
          409: { description: 'Esta solicitud ya fue calificada (RN-07)' },
        },
      },
    },
    '/api/admin/dashboard': {
      get: {
        tags: ['Administración'],
        summary: 'Métricas globales y por municipio desde MongoDB — Admin (RF-21, HU-22)',
        security: [{ bearerAuth: [] }],
        responses: {
          200: { description: 'Conteos de clientes, técnicos, solicitudes por estado, categoría y municipio' },
          403: { description: 'Requiere rol admin' },
        },
      },
    },
    '/api/admin/config': {
      patch: {
        tags: ['Administración'],
        summary: 'Configurar porcentaje de cargo por cancelación — Admin (RN-05)',
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['porcentaje_cargo_cancelacion'],
                properties: {
                  porcentaje_cargo_cancelacion: { type: 'number', example: 20 },
                },
              },
            },
          },
        },
        responses: {
          200: { description: 'Configuración actualizada' },
        },
      },
    },
  },
};
