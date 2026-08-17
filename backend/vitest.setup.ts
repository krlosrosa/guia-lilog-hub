import 'reflect-metadata';

process.env.NODE_ENV ??= 'test';
process.env.DATABASE_URL ??=
  'postgresql://app:app@localhost:5432/guia_comercial';
process.env.JWT_ACCESS_SECRET ??=
  'test-jwt-access-secret-min-32-chars!!';
process.env.REDIS_URL ??= 'redis://localhost:6379';
process.env.CORS_ORIGINS ??= 'http://localhost:3000';
process.env.LOGIN_LOCK_STORE ??= 'memory';
process.env.LOGIN_MAX_FAILURES ??= '5';
process.env.GOOGLE_CLIENT_ID ??= 'test-google-client-id.apps.googleusercontent.com';
process.env.STORAGE_DRIVER ??= 'local';
process.env.STORAGE_LOCAL_PATH ??= './storage';
process.env.STORAGE_LOCAL_BASE_URL ??= 'http://localhost:3002';
process.env.ASAAS_BASE_URL ??= 'https://sandbox.asaas.com/api/v3';
process.env.ASAAS_CHECKOUT_BASE_URL ??= 'https://sandbox.asaas.com';
process.env.ASAAS_API_KEY ??= 'test-asaas-api-key';
process.env.ASAAS_WEBHOOK_TOKEN ??= 'test-asaas-webhook-token';
process.env.APP_PUBLIC_BASE_DOMAIN ??= 'localhost:3000';
process.env.BILLING_TRIAL_DAYS ??= '15';
process.env.BILLING_GRACE_DAYS ??= '10';
process.env.BILLING_CHECKOUT_EXPIRATION_MINUTES ??= '60';
