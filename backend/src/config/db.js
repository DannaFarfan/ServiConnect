import mongoose from 'mongoose';
import { env } from './env.js';

export async function connectDB() {
  mongoose.set('strictQuery', true);
  await mongoose.connect(env.mongoUri);
  console.log(`[MongoDB] Conectado a ${mongoose.connection.host}:${mongoose.connection.port}/${mongoose.connection.name}`);
  return mongoose.connection;
}
