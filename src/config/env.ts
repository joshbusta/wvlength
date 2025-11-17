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
  nodeEnv: 'development' | 'production' | 'test';
  isDevelopment: boolean;
  isProduction: boolean;
  isTest: boolean;
}

/**
 * Validates and provides type-safe access to environment variables
 * @returns Validated environment configuration
 */
function validateEnv(): EnvConfig {
  const nodeEnv = (process.env.NODE_ENV as EnvConfig['nodeEnv']) || 'development';
  
  const config: EnvConfig = {
    discogs: {
      consumerKey: process.env.DISCOGS_CONSUMER_KEY,
      consumerSecret: process.env.DISCOGS_CONSUMER_SECRET,
      hasCredentials: !!(
        process.env.DISCOGS_CONSUMER_KEY && 
        process.env.DISCOGS_CONSUMER_SECRET
      ),
    },
    nodeEnv,
    isDevelopment: nodeEnv === 'development',
    isProduction: nodeEnv === 'production',
    isTest: nodeEnv === 'test',
  };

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
 * ```
 */
export const env = validateEnv();

