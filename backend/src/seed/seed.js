import mongoose from 'mongoose';
import { connectDB } from '../config/db.js';
import { Service } from '../models/Service.js';
import { User } from '../models/User.js';
import { getGlobalConfig } from '../models/AppConfig.js';

const SERVICIOS_BASE = [
  {
    nombre: 'Electricidad',
    descripcion:
      'Diagnóstico y reparación de cortocircuitos, instalación de tomacorrientes, lámparas, breakers, cableado y tableros eléctricos.',
    tarifa_base_referencia: 60000,
    icono: 'zap',
    activo: true,
  },
  {
    nombre: 'Plomería',
    descripcion:
      'Reparación de fugas y goteras, destape de cañerías y desagües, cambio de llaves, sifones, sanitarios y grifería.',
    tarifa_base_referencia: 55000,
    icono: 'droplet',
    activo: true,
  },
  {
    nombre: 'Mantenimiento',
    descripcion:
      'Mantenimiento locativo general: pintura, resane de paredes, instalación de repisas y puertas, ajuste de chapas y arreglos del hogar.',
    tarifa_base_referencia: 50000,
    icono: 'wrench',
    activo: true,
  },
];

export async function ensureBaseData() {
  for (const srv of SERVICIOS_BASE) {
    await Service.updateOne(
      { nombre: srv.nombre },
      { $setOnInsert: srv },
      { upsert: true }
    );
  }

  const adminEmail = 'admin@serviconnect.com';
  const adminExiste = await User.findOne({ email: adminEmail });
  if (!adminExiste) {
    await User.create({
      nombre: 'Administrador ServiConnect',
      email: adminEmail,
      password: 'Admin123*',
      telefono: '3000000000',
      direccion: 'Sede Principal',
      municipio: 'Bogotá',
      rol: 'admin',
      aprobado: true,
      estado_aprobacion: 'Aprobado',
      consentimiento_privacidad: true,
    });
  }

  await getGlobalConfig();
}

// Permite ejecutar directamente: npm run seed
const isDirectRun =
  process.argv[1] && process.argv[1].replace(/\\/g, '/').endsWith('src/seed/seed.js');

if (isDirectRun) {
  connectDB()
    .then(async () => {
      await ensureBaseData();
      console.log('[Seed] Datos base (categorías, admin y configuración) listos en MongoDB.');
      await mongoose.disconnect();
      process.exit(0);
    })
    .catch((err) => {
      console.error('[Seed] Error:', err);
      process.exit(1);
    });
}
