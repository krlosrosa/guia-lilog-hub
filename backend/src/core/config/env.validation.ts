import * as Joi from 'joi';

export const envValidationSchema = Joi.object({
  NODE_ENV: Joi.string().valid('dev', 'staging', 'prod', 'test').default('dev'),
  PORT: Joi.number().default(3002),
  DATABASE_URL: Joi.string().required(),
  JWT_ACCESS_SECRET: Joi.string().min(32).required(),
  REDIS_URL: Joi.string().required(),
  REDIS_CONNECT_TIMEOUT_MS: Joi.number().integer().min(1000).default(60000),
  CORS_ORIGINS: Joi.string().required(),
  LOGIN_MAX_FAILURES: Joi.number().integer().min(1).default(5),
  LOGIN_LOCK_TTL_SECONDS: Joi.number().integer().min(60).default(900),
  LOGIN_LOCK_STORE: Joi.string().valid('redis', 'memory').default('redis'),
  GOOGLE_CLIENT_ID: Joi.string().min(1).required(),
  STORAGE_DRIVER: Joi.string().valid('local', 's3').default('local'),
  STORAGE_LOCAL_PATH: Joi.string().default('./storage'),
  STORAGE_LOCAL_BASE_URL: Joi.string().uri().default('http://localhost:3002'),
  R2_ACCOUNT_ID: Joi.when('STORAGE_DRIVER', {
    is: 's3',
    then: Joi.string().min(1).required(),
    otherwise: Joi.string().optional(),
  }),
  R2_ACCESS_KEY_ID: Joi.when('STORAGE_DRIVER', {
    is: 's3',
    then: Joi.string().min(1).required(),
    otherwise: Joi.string().optional(),
  }),
  R2_SECRET_ACCESS_KEY: Joi.when('STORAGE_DRIVER', {
    is: 's3',
    then: Joi.string().min(1).required(),
    otherwise: Joi.string().optional(),
  }),
  R2_BUCKET: Joi.when('STORAGE_DRIVER', {
    is: 's3',
    then: Joi.string().min(1).required(),
    otherwise: Joi.string().optional(),
  }),
  R2_ENDPOINT: Joi.when('STORAGE_DRIVER', {
    is: 's3',
    then: Joi.string().uri().optional(),
    otherwise: Joi.string().optional(),
  }),
  STORAGE_PUBLIC_BASE_URL: Joi.when('STORAGE_DRIVER', {
    is: 's3',
    then: Joi.string().uri().required(),
    otherwise: Joi.string().uri().optional(),
  }),
  ASAAS_BASE_URL: Joi.string().uri().required(),
  ASAAS_CHECKOUT_BASE_URL: Joi.string().uri().required(),
  ASAAS_API_KEY: Joi.string().min(1).required(),
  ASAAS_WEBHOOK_TOKEN: Joi.string().min(1).required(),
  APP_PUBLIC_BASE_DOMAIN: Joi.string().min(1).required(),
  BILLING_TRIAL_DAYS: Joi.number().integer().min(0).default(15),
  BILLING_GRACE_DAYS: Joi.number().integer().min(0).default(10),
  BILLING_CHECKOUT_EXPIRATION_MINUTES: Joi.number()
    .integer()
    .min(10)
    .max(1440)
    .default(60),
  BILLING_VITRINE_GATE_ENABLED: Joi.boolean().default(false),
  BILLING_RECONCILE_LOOKBACK_DAYS: Joi.number().integer().min(1).default(35),
  BILLING_RECONCILE_MAX_LOOKUPS: Joi.number().integer().min(1).default(200),
  THROTTLE_DISABLED: Joi.string().valid('true', 'false').optional(),
  OPENAI_API_KEY: Joi.when('NODE_ENV', {
    is: 'test',
    then: Joi.string().min(1).default('test-openai-key'),
    otherwise: Joi.string().min(1).required(),
  }),
  OPENAI_TEXT_MODEL: Joi.string().default('gpt-4.1-mini'),
  OPENAI_CHAT_TIMEOUT_MS: Joi.number().integer().min(1000).default(120_000),
  OPENAI_IMAGE_MODEL: Joi.string().default('gpt-image-1'),
  OPENAI_IMAGE_QUALITY: Joi.string()
    .valid('auto', 'low', 'medium', 'high')
    .default('high'),
  IMAGE_PROVIDER: Joi.string().valid('higgsfield', 'openai').default('higgsfield'),
  HIGGSFIELD_API_KEY_ID: Joi.when('IMAGE_PROVIDER', {
    is: 'higgsfield',
    then: Joi.when('NODE_ENV', {
      is: 'test',
      then: Joi.string().min(1).default('test-higgsfield-key-id'),
      otherwise: Joi.string().min(1).required(),
    }),
    otherwise: Joi.string().optional(),
  }),
  HIGGSFIELD_API_KEY_SECRET: Joi.when('IMAGE_PROVIDER', {
    is: 'higgsfield',
    then: Joi.when('NODE_ENV', {
      is: 'test',
      then: Joi.string().min(1).default('test-higgsfield-key-secret'),
      otherwise: Joi.string().min(1).required(),
    }),
    otherwise: Joi.string().optional(),
  }),
  HIGGSFIELD_BASE_URL: Joi.string()
    .uri()
    .default('https://platform.higgsfield.ai'),
  HIGGSFIELD_SOUL_ENDPOINT: Joi.string().default('/higgsfield-ai/soul/standard'),
  HIGGSFIELD_RESOLUTION: Joi.string().valid('2K', '4K').default('2K'),
  HIGGSFIELD_POLL_INTERVAL_MS: Joi.number().integer().min(500).default(2000),
  HIGGSFIELD_POLL_TIMEOUT_MS: Joi.number().integer().min(5000).default(120000),
  MARKETING_MONTHLY_QUOTA: Joi.number().integer().min(1).default(200),
  EMBEDDING_PROVIDER: Joi.string().valid('openai').default('openai'),
  OPENAI_EMBEDDING_MODEL: Joi.string().default('text-embedding-3-small'),
  EMBEDDING_DIMENSIONS: Joi.number().integer().min(256).max(1536).default(1536),
  SEMANTIC_SEARCH_MIN_SIMILARITY: Joi.number().min(0).max(1).default(0.35),
  SEMANTIC_SEARCH_CANDIDATE_LIMIT: Joi.number().integer().min(1).max(200).default(50),
  SEMANTIC_SEARCH_WEIGHT_SIMILARITY: Joi.number().min(0).max(1).default(0.5),
  SEMANTIC_SEARCH_WEIGHT_RATING: Joi.number().min(0).max(1).default(0.2),
  SEMANTIC_SEARCH_WEIGHT_PROXIMITY: Joi.number().min(0).max(1).default(0.2),
  GUIDE_ASSISTANT_CONVERSATION_TTL_SECONDS: Joi.number().integer().min(60).default(1800),
  GUIDE_ASSISTANT_MAX_SUGGESTIONS: Joi.number().integer().min(1).max(10).default(5),
  GUIDE_ASSISTANT_RATE_LIMIT_PER_MIN: Joi.number().integer().min(1).default(20),
  GUIDE_ASSISTANT_CONVERSATION_STORE: Joi.string()
    .valid('redis', 'memory')
    .default('redis'),
  GUIDE_ASSISTANT_SENDER_REF_SALT: Joi.when('NODE_ENV', {
    is: 'test',
    then: Joi.string().min(16).default('test-guide-assistant-salt'),
    otherwise: Joi.string().min(16).required(),
  }),
  GUIDE_ASSISTANT_LLM_ENABLED: Joi.boolean().default(false),
  GUIDE_ASSISTANT_LLM_MODEL: Joi.string().default('gpt-4.1-mini'),
  GUIDE_ASSISTANT_LLM_MAX_OUTPUT_TOKENS: Joi.number().integer().min(64).max(1024).default(256),
  GUIDE_ASSISTANT_LLM_MAX_CANDIDATES: Joi.number().integer().min(1).max(10).default(5),
  GUIDE_ASSISTANT_LLM_MAX_TURNS: Joi.number().integer().min(1).max(10).default(4),
  GUIDE_ASSISTANT_REPLY_POLISH_ENABLED: Joi.boolean().default(false),
  GUIDE_ASSISTANT_REPLY_POLISH_MAX_OUTPUT_TOKENS: Joi.number().integer().min(64).max(512).default(160),
  CINEMA_COLLECTION_MONTHLY_QUOTA: Joi.number().integer().min(1).default(30),
  CINEMA_EXTRACTION_MAX_CHARS: Joi.number().integer().min(1000).default(120_000),
  CINEMA_EXTRACTION_MAX_OUTPUT_TOKENS: Joi.number()
    .integer()
    .min(512)
    .default(16_384),
  CINEMA_FETCH_TIMEOUT_MS: Joi.number().integer().min(1000).default(15000),
  CINEMA_FETCH_RENDERER: Joi.string()
    .valid('auto', 'static', 'playwright')
    .default('auto'),
  CINEMA_PLAYWRIGHT_TIMEOUT_MS: Joi.number().integer().min(5000).default(45000),
  // Lista separada por vírgula das camadas de extração habilitadas; vazio = todas.
  CINEMA_EXTRACTION_LAYERS: Joi.string()
    .allow('')
    .default('STRUCTURED_DATA,SITE_ADAPTER'),
  CINEMA_TEMPLATE_MIN_SELF_CHECK: Joi.number().min(0).max(1).default(0.9),
  CINEMA_TEMPLATE_MIN_SELF_CHECK_PROPOSAL: Joi.number().min(0).max(1).default(0.7),
  CINEMA_TEMPLATE_DEGRADATION_RATIO: Joi.number().min(0).max(1).default(0.6),
});
