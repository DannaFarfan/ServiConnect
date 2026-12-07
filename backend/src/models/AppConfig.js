import mongoose from 'mongoose';
import { env } from '../config/env.js';

const appConfigSchema = new mongoose.Schema(
  {
    clave: {
      type: String,
      unique: true,
      required: true,
      default: 'global',
    },
    porcentaje_cargo_cancelacion: {
      type: Number,
      min: 0,
      max: 100,
      default: () => env.cancellationFeePercent,
    },
  },
  {
    timestamps: true,
    collection: 'app_configs',
  }
);

export const AppConfig = mongoose.model('AppConfig', appConfigSchema);

export async function getGlobalConfig() {
  let config = await AppConfig.findOne({ clave: 'global' });
  if (!config) {
    config = await AppConfig.create({
      clave: 'global',
      porcentaje_cargo_cancelacion: env.cancellationFeePercent,
    });
  }
  return config;
}
