import dotenv from 'dotenv';
import { z } from 'zod';

if (process.env.NODE_ENV !== 'test') dotenv.config({ quiet: true });

const optional = z.string().trim().optional().transform((v) => v || undefined);

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(5000),
  CLIENT_URL: z.string().min(1, 'comma-separated list of allowed frontend origins'),
  VERCEL_PROJECT: optional,
  VERCEL_SCOPE: optional,
  // Showcase data counts in public numbers unless this is "false".
  INCLUDE_DEMO_DATA: z.string().default('true').transform((v) => v.trim().toLowerCase() !== 'false'),
  MONGO_URI: z.string().regex(/^mongodb(\+srv)?:\/\//, 'must start with mongodb:// or mongodb+srv://'),
  JWT_SECRET: z.string().min(32, 'must be at least 32 characters'),
  JWT_EXPIRES_IN: z.string().default('7d'),
  JWT_COOKIE_EXPIRES_DAYS: z.coerce.number().positive().default(7),
  EMAIL_PROVIDER: z.enum(['brevo', 'resend']).default('brevo'),
  BREVO_API_KEY: optional,
  RESEND_API_KEY: optional,
  EMAIL_FROM: z.string().default('SharePlate <onboarding@resend.dev>'),
  CLOUDINARY_CLOUD_NAME: optional,
  CLOUDINARY_API_KEY: optional,
  CLOUDINARY_API_SECRET: optional,
  GEMINI_API_KEY: optional,
  GEMINI_MODEL: z.string().default('gemini-3.5-flash-lite'),
  GEMINI_FALLBACK_MODEL: z.string().default('gemini-3.1-flash-lite'),
});

/** The website that the API on Render serves. CLIENT_URL can add more addresses. */
const SITE = 'https://s-p-v2.vercel.app';

/** Render always runs in production, even if a local .env was copied into its settings. */
function forHost(source) {
  if (source.RENDER !== 'true') return source;
  const extra = (source.CLIENT_URL ?? '').split(',').map((u) => u.trim()).filter((u) => u && !/\/\/(localhost|127\.0\.0\.1)/.test(u));
  return { ...source, NODE_ENV: 'production', CLIENT_URL: [SITE, ...extra].join(',') };
}

export function parseEnv(source) {
  const result = schema.safeParse(forHost(source));
  if (!result.success) {
    const lines = result.error.issues.map((i) => `  - ${i.path.join('.')}: ${i.message}`);
    throw new Error(`Invalid environment configuration:\n${lines.join('\n')}\nSee backend/.env.example for every variable.`);
  }
  const env = result.data;
  if (env.NODE_ENV === 'production') {
    const key = env.EMAIL_PROVIDER === 'brevo' ? 'BREVO_API_KEY' : 'RESEND_API_KEY';
    const missing = [key, 'CLOUDINARY_CLOUD_NAME', 'CLOUDINARY_API_KEY', 'CLOUDINARY_API_SECRET'].filter((k) => !env[k]);
    if (missing.length) {
      throw new Error(`Missing environment variables required in production:\n${missing.map((m) => `  - ${m}`).join('\n')}`);
    }
  }
  return { ...env, isProd: env.NODE_ENV === 'production', isTest: env.NODE_ENV === 'test' };
}

function load() {
  try {
    return parseEnv(process.env);
  } catch (err) {
    console.error(err.message);
    process.exit(1);
  }
}

export const env = load();
