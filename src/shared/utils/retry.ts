import { logger } from './logger';

const log = logger.context('retry');

/**
 * Configuration options for retry logic
 */
export interface RetryOptions {
  /** Maximum number of attempts (default: 3) */
  maxAttempts?: number;
  
  /** Initial delay in milliseconds (default: 1000) */
  delayMs?: number;
  
  /** Use exponential backoff (default: true) */
  backoff?: boolean;
  
  /** Function to determine if error should trigger retry (default: always retry) */
  shouldRetry?: (error: unknown, attempt: number) => boolean;
  
  /** Callback invoked before each retry attempt */
  onRetry?: (error: unknown, attempt: number) => void;
}

/**
 * Wraps a promise-returning function with automatic retry logic
 * 
 * @param fn - The async function to retry
 * @param options - Retry configuration options
 * @returns Promise that resolves with the function result or rejects with the final error
 * 
 * @example
 * ```typescript
 * // Simple usage
 * const data = await withRetry(() => fetchData());
 * 
 * // With custom options
 * const data = await withRetry(
 *   () => fetchData(),
 *   {
 *     maxAttempts: 5,
 *     delayMs: 2000,
 *     shouldRetry: (error) => error instanceof NetworkError,
 *     onRetry: (error, attempt) => console.log(`Retry attempt ${attempt}`)
 *   }
 * );
 * ```
 */
export async function withRetry<T>(
  fn: () => Promise<T>,
  options: RetryOptions = {}
): Promise<T> {
  const {
    maxAttempts = 3,
    delayMs = 1000,
    backoff = true,
    shouldRetry = () => true,
    onRetry,
  } = options;

  let lastError: unknown;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error;

      // Don't retry on last attempt or if shouldRetry returns false
      if (attempt === maxAttempts || !shouldRetry(error, attempt)) {
        log.error(`Failed after ${attempt} attempts`, error);
        throw error;
      }

      // Calculate delay with optional exponential backoff
      const delay = backoff ? delayMs * Math.pow(2, attempt - 1) : delayMs;

      log.warn(`Attempt ${attempt} failed, retrying in ${delay}ms`, error);

      // Call onRetry callback if provided
      onRetry?.(error, attempt);

      // Wait before retrying
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  }

  throw lastError;
}

/**
 * Common retry predicates for network errors
 */
export const retryPredicates = {
  /**
   * Retry on network errors and 5xx status codes
   */
  networkErrors: (error: unknown): boolean => {
    if (error instanceof TypeError && error.message.includes('fetch')) {
      return true; // Network error
    }
    if (error instanceof Response) {
      return error.status >= 500; // Server error
    }
    return false;
  },

  /**
   * Retry on rate limit errors (429) with longer delay
   */
  rateLimitErrors: (error: unknown): boolean => {
    if (error instanceof Response) {
      return error.status === 429;
    }
    return false;
  },

  /**
   * Retry on timeout errors
   */
  timeoutErrors: (error: unknown): boolean => {
    if (error instanceof Error) {
      return error.name === 'AbortError' || error.message.includes('timeout');
    }
    return false;
  },
};

