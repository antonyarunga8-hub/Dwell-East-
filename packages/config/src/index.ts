import { z } from 'zod';

const bool = z
  .enum(['true', 'false'])
  .optional()
  .transform((v) => v === 'true');

/** Public (browser/mobile-safe) configuration. Never put secrets here. */
export const publicEnvSchema = z.object({
  NEXT_PUBLIC_SITE_URL: z.url().default('http://localhost:3000'),
  NEXT_PUBLIC_FIREBASE_API_KEY: z.string().optional(),
  NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN: z.string().optional(),
  NEXT_PUBLIC_FIREBASE_PROJECT_ID: z.string().optional(),
  NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET: z.string().optional(),
  NEXT_PUBLIC_FIREBASE_APP_ID: z.string().optional(),
});

/** Server-only configuration. Loaded only in Route Handlers / server services. */
export const serverEnvSchema = z.object({
  APP_ENV: z.enum(['development', 'test', 'staging', 'production']).default('development'),
  /** 'firestore' requires Firebase Admin credentials; 'memory' is a non-persistent development/test store. */
  DATA_STORE: z.enum(['firestore', 'memory']).default('memory'),
  FIREBASE_PROJECT_ID: z.string().optional(),
  FIREBASE_CLIENT_EMAIL: z.string().optional(),
  FIREBASE_PRIVATE_KEY: z.string().optional(),
  FIREBASE_STORAGE_BUCKET: z.string().optional(),
  FIRESTORE_EMULATOR_HOST: z.string().optional(),
  FIREBASE_AUTH_EMULATOR_HOST: z.string().optional(),
  /** Development-only header-based identity. Refused when APP_ENV is staging/production. */
  DEV_AUTH_ENABLED: bool,

  DARAJA_ENV: z.enum(['sandbox', 'production']).default('sandbox'),
  DARAJA_CONSUMER_KEY: z.string().optional(),
  DARAJA_CONSUMER_SECRET: z.string().optional(),
  DARAJA_SHORTCODE: z.string().optional(),
  DARAJA_PASSKEY: z.string().optional(),
  DARAJA_CALLBACK_URL: z.url().optional(),
  /** Shared secret appended to callback URL path/query to reject forged callbacks. */
  DARAJA_CALLBACK_TOKEN: z.string().min(24).optional(),
  PAYMENTS_ENABLED: bool,

  WHATSAPP_PHONE_NUMBER_ID: z.string().optional(),
  WHATSAPP_ACCESS_TOKEN: z.string().optional(),
  WHATSAPP_APP_SECRET: z.string().optional(),
  WHATSAPP_VERIFY_TOKEN: z.string().optional(),

  /** Transactional email adapter. Only Resend is implemented; provider choice is pending client approval. */
  EMAIL_PROVIDER: z.enum(['none', 'resend']).default('none'),
  EMAIL_FROM: z.string().optional(),
  RESEND_API_KEY: z.string().optional(),

  /** Marketing connections. Each one works only when all its values are set; see documentation/architecture/integrations.md. */
  META_PAGE_ID: z.string().optional(),
  META_PAGE_ACCESS_TOKEN: z.string().optional(),
  META_INSTAGRAM_ACCOUNT_ID: z.string().optional(),
  LINKEDIN_ORGANIZATION_ID: z.string().optional(),
  LINKEDIN_ACCESS_TOKEN: z.string().optional(),
  YOUTUBE_CHANNEL_ID: z.string().optional(),
  YOUTUBE_API_KEY: z.string().optional(),
  GOOGLE_REPORTING_CLIENT_EMAIL: z.string().optional(),
  GOOGLE_REPORTING_PRIVATE_KEY: z.string().optional(),
  GA4_PROPERTY_ID: z.string().optional(),
  SEARCH_CONSOLE_SITE_URL: z.string().optional(),
  GOOGLE_ADS_CLIENT_ID: z.string().optional(),
  GOOGLE_ADS_CLIENT_SECRET: z.string().optional(),
  GOOGLE_ADS_REFRESH_TOKEN: z.string().optional(),
  GOOGLE_ADS_CUSTOMER_ID: z.string().optional(),
  GOOGLE_ADS_LOGIN_CUSTOMER_ID: z.string().optional(),
  GOOGLE_ADS_DEVELOPER_TOKEN: z.string().optional(),

  /**
   * Marketing assistant. `anthropic` uses Claude; `compatible` is any service with an OpenAI-style chat API. Requests are
   * made by the server only, and only after an administrator switches the assistant on and sets a monthly limit.
   */
  AI_PROVIDER: z.enum(['none', 'anthropic', 'compatible']).default('none'),
  AI_MODEL: z.string().optional(),
  ANTHROPIC_API_KEY: z.string().optional(),
  AI_COMPATIBLE_URL: z.url({ protocol: /^https$/ }).optional(),
  AI_COMPATIBLE_KEY: z.string().optional(),
  /** Needed for any model whose price we do not know, or spending could not be limited. US dollars per million tokens. */
  AI_INPUT_PRICE_USD: z.coerce.number().positive().optional(),
  AI_OUTPUT_PRICE_USD: z.coerce.number().positive().optional(),

  REVALIDATE_SECRET: z.string().min(24).optional(),
  CRON_SECRET: z.string().min(24).optional(),
  /** HMAC key for short-lived CMS preview links. Falls back to a per-process random key in development. */
  CMS_PREVIEW_SECRET: z.string().min(24).optional(),
});

export type PublicEnv = z.infer<typeof publicEnvSchema>;
export type ServerEnv = z.infer<typeof serverEnvSchema>;

export class EnvValidationError extends Error {}

export function loadServerEnv(source: Record<string, string | undefined> = process.env): ServerEnv {
  const parsed = serverEnvSchema.safeParse(source);
  if (!parsed.success) {
    throw new EnvValidationError(
      'Invalid server environment: ' + parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; '),
    );
  }
  const env = parsed.data;
  const isDeployed = env.APP_ENV === 'staging' || env.APP_ENV === 'production';
  if (isDeployed && env.DEV_AUTH_ENABLED) throw new EnvValidationError('DEV_AUTH_ENABLED must be false outside development/test');
  if (isDeployed && env.DATA_STORE !== 'firestore') throw new EnvValidationError('DATA_STORE must be firestore outside development/test');
  if (env.APP_ENV !== 'production' && env.DARAJA_ENV === 'production') throw new EnvValidationError('Production Daraja only allowed when APP_ENV=production');
  return env;
}

/** Which integrations have the configuration they need. Used by health checks and admin integration status. */
export function integrationStatus(env: ServerEnv) {
  return {
    firestore: env.DATA_STORE === 'firestore' && !!(env.FIREBASE_PROJECT_ID && (env.FIRESTORE_EMULATOR_HOST || (env.FIREBASE_CLIENT_EMAIL && env.FIREBASE_PRIVATE_KEY))),
    daraja: !!(env.DARAJA_CONSUMER_KEY && env.DARAJA_CONSUMER_SECRET && env.DARAJA_SHORTCODE && env.DARAJA_PASSKEY && env.DARAJA_CALLBACK_URL && env.DARAJA_CALLBACK_TOKEN),
    paymentsEnabled: env.PAYMENTS_ENABLED,
    whatsapp: !!(env.WHATSAPP_PHONE_NUMBER_ID && env.WHATSAPP_ACCESS_TOKEN),
    email: env.EMAIL_PROVIDER === 'resend' && !!env.EMAIL_FROM && !!env.RESEND_API_KEY,
  };
}
