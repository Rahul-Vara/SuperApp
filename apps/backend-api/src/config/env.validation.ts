import { Logger } from '@nestjs/common';
import { randomBytes } from 'node:crypto';

export interface ValidatedEnv {
  NODE_ENV: string;
  PORT: number;
  DATABASE_URL?: string;
  REDIS_URL?: string;
  JWT_SECRET: string;
  JWT_EXPIRES_IN: string;
  JWT_REFRESH_EXPIRES_IN: string;
  OTP_EXPIRY_MINUTES: number;
  CORS_ORIGINS: string;
  GEMINI_API_KEY?: string;
  GEMINI_MODEL: string;
  PAYMENT_WEBHOOK_SECRET?: string;
  PAYMENT_INTENT_EXPIRY_MINUTES: number;
  RATE_LIMIT_WINDOW_SECONDS: number;
  RATE_LIMIT_MAX_REQUESTS: number;
  RATE_LIMIT_AUTH_MAX_REQUESTS: number;
  UPLOAD_DIR: string;
  UPLOAD_MAX_FILE_SIZE_BYTES: number;
  STORAGE_PROVIDER: 'LOCAL' | 'S3';
  STORAGE_BUCKET?: string;
  STORAGE_REGION?: string;
  STORAGE_ENDPOINT?: string;
  STORAGE_ACCESS_KEY_ID?: string;
  STORAGE_SECRET_ACCESS_KEY?: string;
  MALWARE_SCANNER_MODE: 'BUILTIN' | 'CLAMD';
  CLAMD_HOST: string;
  CLAMD_PORT: number;
  SMS_PROVIDER: 'SANDBOX' | 'TWILIO' | 'MSG91' | 'AWS_SNS';
  EMAIL_PROVIDER: 'SANDBOX' | 'SMTP' | 'SES' | 'RESEND' | 'SENDGRID';
  TRUST_PROXY: string;
  RATE_LIMIT_FAIL_CLOSED_IN_PROD: boolean;
  SWAGGER_ENABLED: boolean;
  APP_URL: string;
}

const ALLOWED_NODE_ENVS = new Set(['development', 'test', 'staging', 'production']);

function parseStrictIntEnv(
  config: Record<string, unknown>,
  key: string,
  fallback: number,
  min = 1,
  max = Number.MAX_SAFE_INTEGER,
): number {
  const raw = config[key];
  if (raw === undefined || raw === null || String(raw).trim() === '') {
    return fallback;
  }
  const str = String(raw).trim();
  if (!/^-?\d+$/.test(str)) {
    throw new Error(`Invalid ${key} environment variable: '${str}' must be an integer`);
  }
  const parsed = Number(str);
  if (!Number.isSafeInteger(parsed) || parsed < min || parsed > max) {
    throw new Error(`Invalid ${key} environment variable: '${str}' must be between ${min} and ${max}`);
  }
  return parsed;
}

const KNOWN_PLACEHOLDER_PATTERNS = [
  /dev_jwt_secret/i,
  /change_me/i,
  /placeholder/i,
  /example/i,
  /superapp_dev/i,
  /^(secret|password|jwt_secret|123456)+$/i,
];

let ephemeralDevSecret: string | null = null;

function getEphemeralDevSecret(): string {
  if (!ephemeralDevSecret) {
    ephemeralDevSecret = randomBytes(48).toString('hex');
  }
  return ephemeralDevSecret;
}

export function isWeakOrPlaceholderSecret(secret: string): boolean {
  if (secret.length < 32) return true;
  if (KNOWN_PLACEHOLDER_PATTERNS.some((pattern) => pattern.test(secret))) return true;
  const uniqueChars = new Set(secret).size;
  return uniqueChars < 8;
}

export function validateEnv(config: Record<string, unknown>): ValidatedEnv {
  const logger = new Logger('EnvConfig');
  const nodeEnv = String(config.NODE_ENV ?? 'development').trim().toLowerCase();
  if (!ALLOWED_NODE_ENVS.has(nodeEnv)) {
    throw new Error(
      `Invalid NODE_ENV '${nodeEnv}'; expected one of: development, test, staging, production`,
    );
  }
  const isProd = nodeEnv === 'production';
  const port = parseStrictIntEnv(config, 'PORT', 4000, 1, 65535);

  const rawJwtSecret = config.JWT_SECRET !== undefined ? String(config.JWT_SECRET).trim() : '';
  let jwtSecret = rawJwtSecret;

  if (!jwtSecret) {
    if (isProd) {
      throw new Error('JWT_SECRET is required in production and must be at least 32 characters');
    }
    jwtSecret = getEphemeralDevSecret();
    logger.warn(
      'JWT_SECRET not set in development; generated an ephemeral per-process 96-char secret. Set a 32+ char JWT_SECRET in .env for persistent dev sessions.',
    );
  } else if (isWeakOrPlaceholderSecret(jwtSecret)) {
    throw new Error(
      'JWT_SECRET is too weak or uses a placeholder value; configure a high-entropy secret of at least 32 characters',
    );
  }

  const databaseUrl = config.DATABASE_URL ? String(config.DATABASE_URL).trim() : undefined;
  if (isProd && !databaseUrl) {
    throw new Error('DATABASE_URL is required in production');
  }
  if (databaseUrl && !/^postgres(ql)?:\/\//i.test(databaseUrl)) {
    throw new Error('DATABASE_URL must be a valid postgres:// or postgresql:// connection string');
  }

  const redisUrl = config.REDIS_URL ? String(config.REDIS_URL).trim() : undefined;
  if (isProd && !redisUrl) {
    throw new Error('REDIS_URL is required in production for distributed rate limiting');
  }
  if (redisUrl && !/^rediss?:\/\//i.test(redisUrl)) {
    throw new Error('REDIS_URL must start with redis:// or rediss://');
  }

  const corsOriginsRaw =
    config.CORS_ORIGINS !== undefined ? String(config.CORS_ORIGINS).trim() : '';
  if (isProd && (!corsOriginsRaw || corsOriginsRaw.includes('*'))) {
    throw new Error(
      'CORS_ORIGINS must be explicitly configured in production and cannot contain wildcard *',
    );
  }
  const corsOrigins =
    corsOriginsRaw || 'http://localhost:5173,http://localhost:5174,http://localhost:5175';

  const paymentWebhookSecret = config.PAYMENT_WEBHOOK_SECRET
    ? String(config.PAYMENT_WEBHOOK_SECRET).trim()
    : undefined;
  if (isProd && (!paymentWebhookSecret || paymentWebhookSecret.length < 24)) {
    throw new Error(
      'PAYMENT_WEBHOOK_SECRET is required in production and must be at least 24 characters',
    );
  }
  if (paymentWebhookSecret && paymentWebhookSecret.length < 24) {
    throw new Error('PAYMENT_WEBHOOK_SECRET must be at least 24 characters when configured');
  }

  const storageProviderRaw = String(config.STORAGE_PROVIDER ?? 'LOCAL')
    .trim()
    .toUpperCase();
  if (storageProviderRaw !== 'LOCAL' && storageProviderRaw !== 'S3') {
    throw new Error(`Invalid STORAGE_PROVIDER '${storageProviderRaw}'; expected LOCAL or S3`);
  }
  const storageProvider = storageProviderRaw as 'LOCAL' | 'S3';

  const storageBucket = config.STORAGE_BUCKET ? String(config.STORAGE_BUCKET).trim() : undefined;
  const storageRegion = config.STORAGE_REGION ? String(config.STORAGE_REGION).trim() : undefined;
  const storageEndpoint = config.STORAGE_ENDPOINT
    ? String(config.STORAGE_ENDPOINT).trim()
    : undefined;
  const storageAccessKeyId = config.STORAGE_ACCESS_KEY_ID
    ? String(config.STORAGE_ACCESS_KEY_ID).trim()
    : undefined;
  const storageSecretAccessKey = config.STORAGE_SECRET_ACCESS_KEY
    ? String(config.STORAGE_SECRET_ACCESS_KEY).trim()
    : undefined;

  if (storageProvider === 'S3' && (!storageBucket || !storageAccessKeyId || !storageSecretAccessKey)) {
    throw new Error(
      'STORAGE_BUCKET, STORAGE_ACCESS_KEY_ID, and STORAGE_SECRET_ACCESS_KEY are required when STORAGE_PROVIDER=S3',
    );
  }

  if (isProd && storageProvider === 'LOCAL' && String(config.ALLOW_LOCAL_STORAGE_IN_PROD ?? 'false') !== 'true') {
    throw new Error(
      'STORAGE_PROVIDER=S3 is required in production unless ALLOW_LOCAL_STORAGE_IN_PROD=true is explicitly set',
    );
  }

  const scannerRaw = String(config.MALWARE_SCANNER_MODE ?? 'BUILTIN')
    .trim()
    .toUpperCase();
  if (scannerRaw !== 'BUILTIN' && scannerRaw !== 'CLAMD') {
    throw new Error(`Invalid MALWARE_SCANNER_MODE '${scannerRaw}'; expected BUILTIN or CLAMD`);
  }
  if (
    isProd &&
    scannerRaw !== 'CLAMD' &&
    String(config.ALLOW_BUILTIN_SCANNER_IN_PROD ?? 'false') !== 'true'
  ) {
    throw new Error(
      'MALWARE_SCANNER_MODE=CLAMD is required in production unless ALLOW_BUILTIN_SCANNER_IN_PROD=true is explicitly set',
    );
  }

  const smsProviderRaw = String(config.SMS_PROVIDER ?? 'SANDBOX')
    .trim()
    .toUpperCase();
  if (!['SANDBOX', 'TWILIO', 'MSG91', 'AWS_SNS'].includes(smsProviderRaw)) {
    throw new Error(
      `Invalid SMS_PROVIDER '${smsProviderRaw}'; expected SANDBOX, TWILIO, MSG91, or AWS_SNS`,
    );
  }
  const emailProviderRaw = String(config.EMAIL_PROVIDER ?? 'SANDBOX')
    .trim()
    .toUpperCase();
  if (!['SANDBOX', 'SMTP', 'SES', 'RESEND', 'SENDGRID'].includes(emailProviderRaw)) {
    throw new Error(
      `Invalid EMAIL_PROVIDER '${emailProviderRaw}'; expected SANDBOX, SMTP, SES, RESEND, or SENDGRID`,
    );
  }
  if (
    isProd &&
    (smsProviderRaw === 'SANDBOX' || emailProviderRaw === 'SANDBOX') &&
    String(config.ALLOW_SANDBOX_OTP_IN_PROD ?? 'false') !== 'true'
  ) {
    throw new Error(
      'Production SMS_PROVIDER and EMAIL_PROVIDER must be configured (non-SANDBOX) unless ALLOW_SANDBOX_OTP_IN_PROD=true is explicitly set',
    );
  }

  const trustProxy = String(config.TRUST_PROXY ?? 'false').trim();
  const rateLimitFailClosed =
    String(config.RATE_LIMIT_FAIL_CLOSED_IN_PROD ?? (isProd ? 'true' : 'false')).toLowerCase() ===
    'true';

  return {
    NODE_ENV: nodeEnv,
    PORT: port,
    DATABASE_URL: databaseUrl,
    REDIS_URL: redisUrl,
    JWT_SECRET: jwtSecret,
    JWT_EXPIRES_IN: String(config.JWT_EXPIRES_IN ?? '15m'),
    JWT_REFRESH_EXPIRES_IN: String(config.JWT_REFRESH_EXPIRES_IN ?? '7d'),
    OTP_EXPIRY_MINUTES: parseStrictIntEnv(config, 'OTP_EXPIRY_MINUTES', 5, 1, 60),
    CORS_ORIGINS: corsOrigins,
    GEMINI_API_KEY: config.GEMINI_API_KEY ? String(config.GEMINI_API_KEY).trim() : undefined,
    GEMINI_MODEL: String(config.GEMINI_MODEL ?? 'gemini-2.5-flash'),
    PAYMENT_WEBHOOK_SECRET: paymentWebhookSecret,
    PAYMENT_INTENT_EXPIRY_MINUTES: parseStrictIntEnv(
      config,
      'PAYMENT_INTENT_EXPIRY_MINUTES',
      15,
      1,
      1440,
    ),
    RATE_LIMIT_WINDOW_SECONDS: parseStrictIntEnv(config, 'RATE_LIMIT_WINDOW_SECONDS', 60, 1, 86400),
    RATE_LIMIT_MAX_REQUESTS: parseStrictIntEnv(config, 'RATE_LIMIT_MAX_REQUESTS', 240, 1, 100000),
    RATE_LIMIT_AUTH_MAX_REQUESTS: parseStrictIntEnv(
      config,
      'RATE_LIMIT_AUTH_MAX_REQUESTS',
      12,
      1,
      1000,
    ),
    UPLOAD_DIR: String(config.UPLOAD_DIR ?? './uploads'),
    UPLOAD_MAX_FILE_SIZE_BYTES: parseStrictIntEnv(
      config,
      'UPLOAD_MAX_FILE_SIZE_BYTES',
      5_242_880,
      1024,
      104_857_600,
    ),
    STORAGE_PROVIDER: storageProvider,
    STORAGE_BUCKET: storageBucket,
    STORAGE_REGION: storageRegion ?? 'ap-south-1',
    STORAGE_ENDPOINT: storageEndpoint,
    STORAGE_ACCESS_KEY_ID: storageAccessKeyId,
    STORAGE_SECRET_ACCESS_KEY: storageSecretAccessKey,
    MALWARE_SCANNER_MODE: scannerRaw as 'BUILTIN' | 'CLAMD',
    CLAMD_HOST: String(config.CLAMD_HOST ?? '127.0.0.1'),
    CLAMD_PORT: parseStrictIntEnv(config, 'CLAMD_PORT', 3310, 1, 65535),
    SMS_PROVIDER: smsProviderRaw as ValidatedEnv['SMS_PROVIDER'],
    EMAIL_PROVIDER: emailProviderRaw as ValidatedEnv['EMAIL_PROVIDER'],
    TRUST_PROXY: trustProxy,
    RATE_LIMIT_FAIL_CLOSED_IN_PROD: rateLimitFailClosed,
    SWAGGER_ENABLED: String(config.SWAGGER_ENABLED ?? (isProd ? 'false' : 'true')).toLowerCase() !== 'false',
    APP_URL: String(config.APP_URL ?? `http://localhost:${port}`),
  };
}
