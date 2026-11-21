import { logger } from '@/shared/utils/logger';

const log = logger.context('env');

/**
 * Application environment configuration
 */
interface EnvConfig {
  discogs: {
    consumerKey?: string;
    consumerSecret?: string;
    hasCredentials: boolean;
  };
  spotify: {
    clientId?: string;
    clientSecret?: string;
    hasCredentials: boolean;
  };
  auth: {
    secretConfigured: boolean;
    googleIdConfigured: boolean;
    googleSecretConfigured: boolean;
    hasGoogleCredentials: boolean;
  };
  database: {
    urlConfigured: boolean;
  };
  r2: {
    accountId?: string;
    accessKeyId?: string;
    secretAccessKey?: string;
    bucket?: string;
    publicBaseUrl?: string;
    hasCredentials: boolean;
  };
  nodeEnv: 'development' | 'production' | 'test';
  isDevelopment: boolean;
  isProduction: boolean;
  isTest: boolean;
}

/**
 * Validates and provides type-safe access to environment variables.
 * Never logs secret values — only whether they are configured.
 */
function validateEnv(): EnvConfig {
  const nodeEnv = (process.env.NODE_ENV as EnvConfig['nodeEnv']) || 'development';

  const authSecret = process.env.AUTH_SECRET;
  const googleId = process.env.AUTH_GOOGLE_ID;
  const googleSecret = process.env.AUTH_GOOGLE_SECRET;
  const databaseUrl = process.env.DATABASE_URL;
  const r2AccountId = process.env.R2_ACCOUNT_ID;
  const r2AccessKeyId = process.env.R2_ACCESS_KEY_ID;
  const r2SecretAccessKey = process.env.R2_SECRET_ACCESS_KEY;
  const r2Bucket = process.env.R2_BUCKET;
  const r2PublicBaseUrl = process.env.R2_PUBLIC_BASE_URL;

  const config: EnvConfig = {
    discogs: {
      consumerKey: process.env.DISCOGS_CONSUMER_KEY,
      consumerSecret: process.env.DISCOGS_CONSUMER_SECRET,
      hasCredentials: !!(
        process.env.DISCOGS_CONSUMER_KEY &&
        process.env.DISCOGS_CONSUMER_SECRET
      ),
    },
    spotify: {
      clientId: process.env.SPOTIFY_CLIENT_ID,
      clientSecret: process.env.SPOTIFY_CLIENT_SECRET,
      hasCredentials: !!(
        process.env.SPOTIFY_CLIENT_ID &&
        process.env.SPOTIFY_CLIENT_SECRET
      ),
    },
    auth: {
      secretConfigured: !!authSecret,
      googleIdConfigured: !!googleId,
      googleSecretConfigured: !!googleSecret,
      hasGoogleCredentials: !!(googleId && googleSecret),
    },
    database: {
      urlConfigured: !!databaseUrl,
    },
    r2: {
      accountId: r2AccountId,
      accessKeyId: r2AccessKeyId,
      secretAccessKey: r2SecretAccessKey,
      bucket: r2Bucket,
      publicBaseUrl: r2PublicBaseUrl?.replace(/\/$/, ""),
      hasCredentials: !!(
        r2AccountId &&
        r2AccessKeyId &&
        r2SecretAccessKey &&
        r2Bucket &&
        r2PublicBaseUrl
      ),
    },
    nodeEnv,
    isDevelopment: nodeEnv === 'development',
    isProduction: nodeEnv === 'production',
    isTest: nodeEnv === 'test',
  };

  if (!config.database.urlConfigured) {
    log.warn(
      'DATABASE_URL is not configured. ' +
        'Auth sessions and reviews require a Postgres connection (e.g. Neon). ' +
        'Set DATABASE_URL in frontend/.env.local — see frontend/.env.example.'
    );
  } else {
    log.info('DATABASE_URL configured');
  }

  if (!config.auth.secretConfigured) {
    log.warn(
      'AUTH_SECRET is not configured. ' +
        'Auth.js needs a secret for signing cookies/tokens. ' +
        'Set AUTH_SECRET in frontend/.env.local — see frontend/.env.example.'
    );
  } else {
    log.info('AUTH_SECRET configured');
  }

  if (!config.auth.hasGoogleCredentials) {
    log.warn(
      'Google OAuth credentials not fully configured. ' +
        'Sign-in with Google will not work until AUTH_GOOGLE_ID and AUTH_GOOGLE_SECRET are set. ' +
        'See frontend/.env.example.'
    );
  } else {
    log.info('Google OAuth credentials configured');
  }

  // Warn if Discogs credentials are missing (non-critical)
  if (!config.discogs.hasCredentials) {
    log.warn(
      'Discogs API credentials not configured. ' +
        'The app will work with reduced rate limits. ' +
        'Set DISCOGS_CONSUMER_KEY and DISCOGS_CONSUMER_SECRET in .env to enable full API access.'
    );
  } else {
    log.info('Discogs API credentials configured');
  }
  
  if (!config.spotify.hasCredentials) {
    log.warn(
      'Spotify credentials not configured. ' +
        'Album search will not work until SPOTIFY_CLIENT_ID and SPOTIFY_CLIENT_SECRET are set. ' +
        'See frontend/.env.example.'
    );
  } else {
    log.info('Spotify credentials configured');
  }

  if (!config.r2.hasCredentials) {
    log.warn(
      'R2 credentials not fully configured. ' +
        'Album artwork caching requires R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, ' +
        'R2_SECRET_ACCESS_KEY, R2_BUCKET, and R2_PUBLIC_BASE_URL. ' +
        'Set them in frontend/.env.local — see frontend/.env.example.'
    );
  } else {
    log.info('R2 credentials configured');
  }

  return config;
}

/**
 * Centralized environment configuration
 * Use this instead of directly accessing process.env
 *
 * @example
 * ```typescript
 * import { env } from '@/config/env';
 *
 * if (env.discogs.hasCredentials) {
 *   // Use authenticated API calls
 * }
 *
 * if (env.auth.hasGoogleCredentials && env.database.urlConfigured) {
 *   // Auth + DB ready
 * }
 * ```
 */
export const env = validateEnv();
