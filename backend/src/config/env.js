import dotenv from 'dotenv';

dotenv.config();

export const env = {
  port: Number(process.env.PORT) || 4000,
  nodeEnv: process.env.NODE_ENV || 'development',
  mongoUri: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/serviconnect',
  jwtSecret: process.env.JWT_SECRET || 'serviconnect_dev_secret',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '8h',
  cancellationFeePercent: Number(process.env.CANCELLATION_FEE_PERCENT ?? 20),
  aiTimeoutMs: Number(process.env.AI_TIMEOUT_MS ?? 2500),
};
