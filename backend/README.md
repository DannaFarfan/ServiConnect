# ServiConnect — Backend API REST

Backend oficial del proyecto **ServiConnect** (SRS v1.1), desarrollado con **Node.js, Express.js, MongoDB, Mongoose, JWT, bcrypt y motor NLP** para clasificación de servicios a domicilio.

## Requisitos previos

- **Node.js** 18+
- **MongoDB** corriendo localmente en `mongodb://127.0.0.1:27017` (o URI configurada en `.env`).

## Instalación y ejecución

```powershell
cd backend
npm install
npm run dev      # Desarrollo con recarga automática
# o
npm start        # Ejecución estándar
```

Al iniciar, el servidor se conecta a `serviconnect` en MongoDB y ejecuta el seed inicial automáticamente (`Electricidad`, `Plomería`, `Mantenimiento` y cuenta de administrador por defecto):

- **Admin por defecto:** `admin@serviconnect.com` / `Admin123*`
- **Health check:** `http://localhost:4000/api/health`
- **Documentación interactiva (Swagger UI):** `http://localhost:4000/api/docs`
- **Especificación OpenAPI JSON:** `http://localhost:4000/api/docs.json`

## Verificación automática

```powershell
cd backend
npm run test:api
```

## Estructura de la base de datos (MongoDB)

| Colección | Propósito | Índices principales |
| --- | --- | --- |
| `users` | Clientes, técnicos y administradores (`rol`) | `email` (único), `{ rol, especialidad, zonas_cobertura, aprobado, disponible }` |
| `services` | Catálogo de categorías de servicios (`activo`) | `nombre` (único) |
| `requests` | Solicitudes, historial de estados, cargos y reseñas | `{ estado, servicio_id }`, `{ cliente_id }`, `{ tecnico_id }` |
| `app_configs` | Configuración global (porcentaje de cargo por cancelación) | `clave` (único) |

## Autenticación y autorización

- Las contraseñas se cifran con **bcrypt (10 rondas de salt)** (RNF-03).
- El login emite un **JWT con expiración de 8 horas**.
- En rutas protegidas envía el encabezado:
  ```http
  Authorization: Bearer <TOKEN_JWT>
  ```
- Si falta el token o expiró → `HTTP 401`. Si el rol no tiene permiso → `HTTP 403`.

## Referencia de Endpoints REST

### Sistema
| Método | Ruta | Acceso | Descripción |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Público | Verifica estado del servidor y conexión a MongoDB |
| `GET` | `/api/docs` | Público | Documentación interactiva Swagger UI |
| `GET` | `/api/docs.json` | Público | Esquema OpenAPI 3.0 en formato JSON |

### Autenticación y Usuarios
| Método | Ruta | Acceso | Descripción |
| --- | --- | --- | --- |
| `POST` | `/api/auth/register` | Público | Registro de cliente (RF-01, RN-08) |
| `POST` | `/api/auth/login` | Público | Inicio de sesión unificado y emisión de JWT (RF-02) |
| `GET` | `/api/users/me` | Autenticado | Consulta el perfil del usuario actual |
| `PATCH` | `/api/users/me` | Cliente / Técnico | Actualiza teléfono, dirección, cobertura o contraseña (RF-03, HU-11, HU-21) |

### Técnicos
| Método | Ruta | Acceso | Descripción |
| --- | --- | --- | --- |
| `POST` | `/api/technicians/register` | Público | Registro de técnico en estado `Pendiente` (RF-05, RF-06) |
| `GET` | `/api/technicians` | Cliente / Admin | Lista técnicos filtrables por `especialidad` y `municipio` (RF-10, RN-09) |
| `PATCH` | `/api/technicians/:id/approve` | Admin | Aprueba o rechaza un técnico (`{ "aprobado": true \| false }`) (RF-06) |
| `PATCH` | `/api/technicians/:id/availability` | Técnico | Activa o desactiva disponibilidad (`{ "disponible": true \| false }`) (RF-07) |

### Servicios (CRUD)
| Método | Ruta | Acceso | Descripción |
| --- | --- | --- | --- |
| `GET` | `/api/services` | Público | Lista categorías activas (`?incluirInactivos=true` para incluir inactivas) |
| `POST` | `/api/services` | Admin | Crea una nueva categoría de servicio (RF-09) |
| `PATCH` | `/api/services/:id` | Admin | Edita o desactiva una categoría (RF-09) |
| `DELETE` | `/api/services/:id` | Admin | Desactiva (borrado lógico) una categoría sin borrar su historial (HU-23) |

### Inteligencia Artificial (NLP)
| Método | Ruta | Acceso | Descripción |
| --- | --- | --- | --- |
| `POST` | `/api/ai/classify` | Cliente | Clasifica `descripcion_problema` en < 2.5 s y sugiere categoría + técnicos disponibles (RF-17, RF-18, RF-23) |

### Solicitudes
| Método | Ruta | Acceso | Descripción |
| --- | --- | --- | --- |
| `POST` | `/api/requests` | Cliente | Crea solicitud en `Pendiente` validando cobertura en el municipio (RF-12, RN-11) |
| `GET` | `/api/requests` | Autenticado | Lista solicitudes filtradas según rol (`?estado=`, `?vista=bandeja\|asignadas`, `?historial=true`) |
| `GET` | `/api/requests/:id` | Propietario / Técnico / Admin | Consulta detalle e `historial_estados` cronológico (RF-14) |
| `PATCH` | `/api/requests/:id/status` | Técnico / Cliente | Cambia estado respetando `Pendiente → Aceptada → En Proceso → Finalizada` y cancelación con cargo (RN-01, RN-03, RN-05) |
| `POST` | `/api/requests/:id/reject` | Técnico | Rechaza solicitud individualmente sin cancelarla (RF-20, RN-06) |
| `POST` | `/api/requests/:id/review` | Cliente | Califica (1–5) una solicitud `Finalizada` y recalcula promedio del técnico (RF-16, RN-04, RN-07) |

### Administración
| Método | Ruta | Acceso | Descripción |
| --- | --- | --- | --- |
| `GET` | `/api/admin/dashboard` | Admin | Métricas reales desde MongoDB: clientes, técnicos, solicitudes por estado, categoría y municipio (RF-21, HU-22) |
| `PATCH` | `/api/admin/config` | Admin | Actualiza `porcentaje_cargo_cancelacion` (RN-05) |
