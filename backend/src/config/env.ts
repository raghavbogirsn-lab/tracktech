import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const resolvedDatabaseUrl =
  process.env.DATABASE_URL ||
  process.env.POSTGRES_PRISMA_URL ||
  process.env.POSTGRES_URL ||
  '';

if (resolvedDatabaseUrl && !process.env.DATABASE_URL) {
  process.env.DATABASE_URL = resolvedDatabaseUrl;
}

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'staging', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  FRONTEND_URL: z.string().default('http://localhost:3000'),
  DATABASE_URL: process.env.VERCEL ? z.string().optional().default('') : z.string().min(1),
  SUPABASE_URL: z.string().optional().default(''),
  SUPABASE_PUBLISHABLE_KEY: z.string().optional().default(''),
  JWT_SECRET: z.string().min(16),
  JWT_EXPIRES_IN: z.string().default('7d'),
  COOKIE_SECRET: z.string().default('tracktech-cookie-secret'),
  REDIS_URL: z.string().optional().default(''),
  IRCTC_API_KEY: z.string().optional().default(''),
  IRCTC_PARTNER_ID: z.string().optional().default(''),
  NTES_LIVE_API_KEY: z.string().optional().default(''),
  NTES_BASE_URL: z.string().optional().default(''),
  PNR_API_KEY: z.string().optional().default(''),
  MAPS_PROVIDER: z.string().default('openstreetmap'),
  GOOGLE_MAPS_API_KEY: z.string().optional().default(''),
  MAPBOX_ACCESS_TOKEN: z.string().optional().default(''),
  FCM_PROJECT_ID: z.string().optional().default(''),
  SMTP_HOST: z.string().optional().default(''),
  SMS_PROVIDER_API_KEY: z.string().optional().default(''),
  ECATERING_API_KEY: z.string().optional().default(''),
  PAYMENT_GATEWAY_KEY: z.string().optional().default(''),
});

const parsed = envSchema.safeParse(process.env);
if (!parsed.success) {
  console.error('Invalid environment configuration:', parsed.error.flatten().fieldErrors);
  process.exit(1);
}

export const env = parsed.data;

export const integrationAvailability = {
  irctcBooking: Boolean(env.IRCTC_API_KEY && env.IRCTC_PARTNER_ID),
  ntesLive: Boolean(env.NTES_LIVE_API_KEY && env.NTES_BASE_URL),
  pnrEnquiry: Boolean(env.PNR_API_KEY),
  mapsRouting: Boolean(env.GOOGLE_MAPS_API_KEY || env.MAPBOX_ACCESS_TOKEN || env.MAPS_PROVIDER === 'openstreetmap'),
  pushNotifications: Boolean(env.FCM_PROJECT_ID),
  email: Boolean(env.SMTP_HOST),
  sms: Boolean(env.SMS_PROVIDER_API_KEY),
  eCatering: Boolean(env.ECATERING_API_KEY),
  paymentGateway: Boolean(env.PAYMENT_GATEWAY_KEY),
};
