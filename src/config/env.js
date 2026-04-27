'use strict';

require('dotenv').config();

const toInt = (v, d) => {
  const n = parseInt(v, 10);
  return Number.isFinite(n) ? n : d;
};

const toBool = (v, d = false) => {
  if (v === undefined || v === null || v === '') return d;
  return ['1', 'true', 'yes', 'on'].includes(String(v).toLowerCase());
};

const required = (key, val) => {
  if (!val) {
    throw new Error(
      `Missing required environment variable: ${key}. See .env.example.`,
    );
  }
  return val;
};

const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: toInt(process.env.PORT, 4000),
  appBaseUrl: process.env.APP_BASE_URL || `http://localhost:${toInt(process.env.PORT, 4000)}`,

  databaseUrl: required('DATABASE_URL', process.env.DATABASE_URL),

  jwt: {
    secret: required('JWT_SECRET', process.env.JWT_SECRET),
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  },

  bcryptSaltRounds: toInt(process.env.BCRYPT_SALT_ROUNDS, 10),

  upload: {
    maxSizeMb: toInt(process.env.MAX_UPLOAD_SIZE_MB, 10),
    allowedMimeTypes: (process.env.ALLOWED_MIME_TYPES || 'image/jpeg,image/png,image/gif')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean),
  },

  storage: {
    localDir: process.env.LOCAL_UPLOAD_DIR || 'uploads',
    s3: {
      bucket: process.env.S3_BUCKET || '',
      region: process.env.S3_REGION || '',
      accessKeyId: process.env.AWS_ACCESS_KEY_ID || '',
      secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY || '',
      useSignedUrls: toBool(process.env.S3_USE_SIGNED_URLS, false),
    },
    supabase: {
      url: process.env.SUPABASE_URL || '',
      serviceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY || '',
      bucket: process.env.SUPABASE_STORAGE_BUCKET || '',
    },
  },

  cache: {
    redisUrl: process.env.REDIS_URL || '',
    ttlSeconds: toInt(process.env.CACHE_TTL_SECONDS, 15),
  },

  rateLimit: {
    publicWindowMs: toInt(process.env.PUBLIC_RATE_LIMIT_WINDOW_MS, 60_000),
    publicMax: toInt(process.env.PUBLIC_RATE_LIMIT_MAX, 120),
  },

  seed: {
    principalEmail: process.env.SEED_PRINCIPAL_EMAIL || 'principal@school.test',
    principalPassword: process.env.SEED_PRINCIPAL_PASSWORD || 'principal123',
    teacherEmail: process.env.SEED_TEACHER_EMAIL || 'teacher@school.test',
    teacherPassword: process.env.SEED_TEACHER_PASSWORD || 'teacher123',
  },
};

env.storage.s3.enabled = Boolean(
  env.storage.s3.bucket &&
    env.storage.s3.region &&
    env.storage.s3.accessKeyId &&
    env.storage.s3.secretAccessKey,
);

env.storage.supabase.enabled = Boolean(
  env.storage.supabase.url &&
    env.storage.supabase.serviceRoleKey &&
    env.storage.supabase.bucket,
);

if (env.storage.s3.enabled) {
  env.storage.driver = 's3';
} else if (env.storage.supabase.enabled) {
  env.storage.driver = 'supabase';
} else {
  env.storage.driver = 'local';
}

env.cache.driver = env.cache.redisUrl ? 'redis' : 'memory';

module.exports = env;
