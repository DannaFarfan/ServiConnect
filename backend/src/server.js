import { connectDB } from './config/db.js';
import { env } from './config/env.js';
import { createApp } from './app.js';
import { ensureBaseData } from './seed/seed.js';

async function startServer() {
  try {
    await connectDB();
    await ensureBaseData();

    const app = createApp();
    app.listen(env.port, () => {
      console.log(`[ServiConnect] Servidor escuchando en http://localhost:${env.port}`);
      console.log(`[ServiConnect] Health check: http://localhost:${env.port}/api/health`);
      console.log(`[ServiConnect] Swagger Docs: http://localhost:${env.port}/api/docs`);
    });
  } catch (error) {
    console.error('[ServiConnect] Error fatal al iniciar el servidor:', error.message);
    process.exit(1);
  }
}

startServer();
