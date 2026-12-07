/**
 * Script de verificación integral end-to-end del backend ServiConnect.
 * Valida todos los endpoints REST y reglas de negocio (RN-01 a RN-11) contra MongoDB local.
 *
 * Uso: node scripts/verify-backend.js
 */
const BASE_URL = process.env.API_URL || 'http://localhost:4000/api';

async function api(path, { method = 'GET', token, body } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;

  const inicio = Date.now();
  const res = await fetch(`${BASE_URL}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  const ms = Date.now() - inicio;
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data, ms };
}

function assert(condicion, mensaje) {
  if (!condicion) {
    throw new Error(`FALLÓ: ${mensaje}`);
  }
  console.log(`  [OK] ${mensaje}`);
}

async function run() {
  const sufijo = Date.now();
  console.log(`\n=== Verificando ServiConnect Backend en ${BASE_URL} ===\n`);

  // 1. Health & Servicios públicos
  const health = await api('/health');
  assert(health.status === 200 && health.data.ok && health.data.mongodb === 'conectado', `Health check OK (${health.ms} ms)`);

  const services = await api('/services');
  assert(services.status === 200 && services.data.total >= 3, `Catálogo de servicios activo (${services.data.total} categorías)`);

  // 2. Login Admin
  const adminLogin = await api('/auth/login', {
    method: 'POST',
    body: { email: 'admin@serviconnect.com', password: 'Admin123*' },
  });
  assert(adminLogin.status === 200 && adminLogin.data.token, 'Login Admin con JWT');
  const adminToken = adminLogin.data.token;

  // 3. Registro de Cliente (RF-01) y correo duplicado (RN-08)
  const clientEmail = `cliente.${sufijo}@test.com`;
  const clientReg = await api('/auth/register', {
    method: 'POST',
    body: {
      nombre: 'Laura Gómez',
      email: clientEmail,
      password: 'Password123',
      telefono: '3101234567',
      direccion: 'Calle 10 #20-30',
      municipio: 'Medellín',
      consentimiento_privacidad: true,
    },
  });
  assert(clientReg.status === 201 && clientReg.data.token, 'Registro de cliente (RF-01)');
  const clientToken = clientReg.data.token;

  const dupReg = await api('/auth/register', {
    method: 'POST',
    body: {
      nombre: 'Duplicado',
      email: clientEmail,
      password: 'Password123',
      telefono: '3100000000',
      direccion: 'Calle 1',
      municipio: 'Medellín',
    },
  });
  assert(dupReg.status === 409, 'Correo único validado con HTTP 409 (RN-08)');

  // 4. Registro de Técnico (RF-05) -> Pendiente (RF-06 / HU-20)
  const techEmail = `tecnico.${sufijo}@test.com`;
  const techReg = await api('/technicians/register', {
    method: 'POST',
    body: {
      nombre: 'Carlos Ruiz',
      email: techEmail,
      password: 'Password123',
      telefono: '3209876543',
      especialidad: 'Plomería',
      experiencia: '6 años',
      descripcion: 'Especialista en fugas, tuberías y grifería',
      tarifa_base: 80000,
      zonas_cobertura: ['Medellín', 'Envigado'],
    },
  });
  assert(techReg.status === 201 && techReg.data.tecnico.aprobado === false, 'Registro de técnico en estado Pendiente (RF-05, RF-06)');
  const techId = techReg.data.tecnico._id;
  const techToken = techReg.data.token;

  // Técnico no aprobado no puede activar disponibilidad (HU-20) ni abrir dashboard admin (HU-19)
  const availBlocked = await api(`/technicians/${techId}/availability`, {
    method: 'PATCH',
    token: techToken,
    body: { disponible: true },
  });
  assert(availBlocked.status === 403, 'Técnico pendiente bloqueado para activar disponibilidad (HU-20)');

  const roleBlocked = await api('/admin/dashboard', { token: techToken });
  assert(roleBlocked.status === 403, 'Técnico bloqueado en ruta de admin con HTTP 403 (HU-19)');

  // 5. Admin aprueba técnico (RF-06) y técnico activa disponibilidad (RF-07)
  const approve = await api(`/technicians/${techId}/approve`, {
    method: 'PATCH',
    token: adminToken,
    body: { aprobado: true },
  });
  assert(approve.status === 200 && approve.data.tecnico.aprobado === true, 'Admin aprueba técnico (RF-06)');

  const availOn = await api(`/technicians/${techId}/availability`, {
    method: 'PATCH',
    token: techToken,
    body: { disponible: true },
  });
  assert(availOn.status === 200 && availOn.data.disponible === true, 'Técnico activa disponibilidad (RF-07)');

  // 6. Consulta de técnicos por especialidad y municipio (RF-10, RF-24, RN-09)
  const techList = await api('/technicians?especialidad=Plomer%C3%ADa&municipio=Medell%C3%ADn', {
    token: clientToken,
  });
  assert(
    techList.status === 200 && techList.data.tecnicos.some((t) => t._id === techId),
    'Cliente encuentra técnico aprobado y disponible en Medellín (RF-10, RF-24)'
  );

  // 7. Motor IA NLP (RF-17, RF-18, RNF-02) y tolerancia a fallos (RF-23)
  const aiOk = await api('/ai/classify', {
    method: 'POST',
    token: clientToken,
    body: { descripcion_problema: 'Gotea la llave del lavamanos del baño', municipio: 'Medellín' },
  });
  assert(
    aiOk.status === 200 && aiOk.data.categoria_ia === 'Plomería' && aiOk.ms < 2500,
    `IA clasifica 'Plomería' en ${aiOk.ms} ms (RF-17, RF-18, RNF-02)`
  );

  const aiFail = await api('/ai/classify', {
    method: 'POST',
    token: clientToken,
    body: { descripcion_problema: 'Prueba fallo', simular_fallo: true },
  });
  assert(aiFail.status === 503 && aiFail.data.fallback_manual === true, 'IA responde fallback manual ante fallo (RF-23)');

  // 8. Validación sin cobertura (RN-11)
  const noCov = await api('/requests', {
    method: 'POST',
    token: clientToken,
    body: {
      categoria_final: 'Plomería',
      descripcion_problema: 'Fuga en tubería',
      direccion_servicio: 'Calle 5 #1-2',
      municipio_servicio: 'MunicipioInexistenteXYZ',
      fecha_servicio: '2026-12-15T14:00:00Z',
    },
  });
  assert(noCov.status === 400 && noCov.data.sin_cobertura === true, 'Rechaza solicitud en municipio sin cobertura (RN-11)');

  // 9. Crear solicitud válida (RF-12) y ciclo completo Pendiente -> Aceptada -> En Proceso -> Finalizada (RN-03)
  const reqCreate = await api('/requests', {
    method: 'POST',
    token: clientToken,
    body: {
      categoria_ia: 'Plomería',
      categoria_final: 'Plomería',
      descripcion_problema: 'Gotea la llave del lavamanos',
      direccion_servicio: 'Calle 10 #20-30',
      municipio_servicio: 'Medellín',
      fecha_servicio: '2026-12-15T14:00:00Z',
    },
  });
  assert(reqCreate.status === 201 && reqCreate.data.solicitud.estado === 'Pendiente', 'Solicitud creada en Pendiente (RF-12)');
  const reqId = reqCreate.data.solicitud._id;

  // Técnico intenta saltar de Pendiente -> Finalizada (RN-03)
  const skipState = await api(`/requests/${reqId}/status`, {
    method: 'PATCH',
    token: techToken,
    body: { estado: 'Finalizada' },
  });
  assert(skipState.status === 403 || skipState.status === 400, 'Bloquea salto de estados (RN-03)');

  // Técnico acepta (RF-13, RN-01)
  const accept = await api(`/requests/${reqId}/status`, {
    method: 'PATCH',
    token: techToken,
    body: { estado: 'Aceptada' },
  });
  assert(accept.status === 200 && accept.data.solicitud.estado === 'Aceptada', 'Técnico acepta solicitud (RF-13)');

  // Técnico inicia -> En Proceso (HU-08)
  const inProgress = await api(`/requests/${reqId}/status`, {
    method: 'PATCH',
    token: techToken,
    body: { estado: 'En Proceso' },
  });
  assert(inProgress.status === 200 && inProgress.data.solicitud.estado === 'En Proceso', 'Técnico inicia servicio (En Proceso)');

  // Cliente intenta cancelar En Proceso -> bloqueado (RN-05)
  const cancelBlocked = await api(`/requests/${reqId}/status`, {
    method: 'PATCH',
    token: clientToken,
    body: { estado: 'Cancelada' },
  });
  assert(cancelBlocked.status === 400, 'Bloquea cancelación en estado En Proceso (RN-05)');

  // Técnico finaliza (HU-08)
  const finish = await api(`/requests/${reqId}/status`, {
    method: 'PATCH',
    token: techToken,
    body: { estado: 'Finalizada' },
  });
  assert(finish.status === 200 && finish.data.solicitud.estado === 'Finalizada', 'Técnico finaliza servicio (Finalizada)');

  // 10. Reseña y recálculo de promedio (RF-16, RN-04, RN-07)
  const review = await api(`/requests/${reqId}/review`, {
    method: 'POST',
    token: clientToken,
    body: { calificacion: 5, comentario: 'Excelente trabajo y puntualidad' },
  });
  assert(
    review.status === 201 && review.data.tecnico_reputacion.calificacion_promedio === 5,
    'Reseña registrada y promedio recalculado a 5.0 (RF-16, RN-04)'
  );

  const dupReview = await api(`/requests/${reqId}/review`, {
    method: 'POST',
    token: clientToken,
    body: { calificacion: 4, comentario: 'Intento duplicado' },
  });
  assert(dupReview.status === 409, 'Bloquea reseña duplicada (RN-07)');

  // 11. Cancelación en estado Aceptada con cargo (RF-15, RN-05, HU-15)
  const req2 = await api('/requests', {
    method: 'POST',
    token: clientToken,
    body: {
      categoria_final: 'Plomería',
      descripcion_problema: 'Sifón tapado',
      direccion_servicio: 'Calle 10 #20-30',
      municipio_servicio: 'Medellín',
      fecha_servicio: '2026-12-16T10:00:00Z',
    },
  });
  const req2Id = req2.data.solicitud._id;
  await api(`/requests/${req2Id}/status`, {
    method: 'PATCH',
    token: techToken,
    body: { estado: 'Aceptada' },
  });

  const cancelPreview = await api(`/requests/${req2Id}/status`, {
    method: 'PATCH',
    token: clientToken,
    body: { estado: 'Cancelada', aceptar_cargo: false },
  });
  assert(
    cancelPreview.status === 409 && cancelPreview.data.requiere_confirmacion && cancelPreview.data.cargo_cancelacion === 16000,
    `Calcula cargo por cancelación ($${cancelPreview.data.cargo_cancelacion}) y pide confirmación (RN-05)`
  );

  const cancelConfirm = await api(`/requests/${req2Id}/status`, {
    method: 'PATCH',
    token: clientToken,
    body: { estado: 'Cancelada', aceptar_cargo: true },
  });
  assert(
    cancelConfirm.status === 200 && cancelConfirm.data.solicitud.cargo_cancelacion === 16000,
    'Cancela solicitud Aceptada registrando cargo_cancelacion en MongoDB (RF-15, RN-05)'
  );

  // 12. Dashboard Administrativo (RF-21, HU-22)
  const dash = await api('/admin/dashboard', { token: adminToken });
  assert(
    dash.status === 200 &&
      dash.data.resumen.clientes >= 1 &&
      dash.data.resumen.total_solicitudes >= 2 &&
      Array.isArray(dash.data.por_municipio),
    `Dashboard administrativo con métricas reales desde MongoDB (${dash.ms} ms)`
  );

  console.log('\n=== TODAS LAS VERIFICACIONES PASARON CORRECTAMENTE ===\n');
}

run().catch((err) => {
  console.error('\nERROR EN VERIFICACIÓN:', err.message);
  process.exit(1);
});
