/**
 * Logger utility with environment-based filtering and context support
 * Provides structured logging with automatic development/production mode handling
 */

type LogLevel = 'debug' | 'info' | 'warn' | 'error';

/**
 * Logger class with support for different log levels and contexts
 */
class Logger {
  private isDev: boolean;
  private enabledLevels: Set<LogLevel>;
  
  constructor() {
    this.isDev = process.env.NODE_ENV === 'development';
    this.enabledLevels = new Set(['warn', 'error']);
    
    // Enable debug and info logs in development
    if (this.isDev) {
      this.enabledLevels.add('debug');
      this.enabledLevels.add('info');
    }
  }
  
  /**
   * Internal logging method
   */
  private log(level: LogLevel, message: string, data?: unknown) {
    if (!this.enabledLevels.has(level)) return;
    
    const timestamp = new Date().toISOString();
    const prefix = `[${timestamp}] [${level.toUpperCase()}]`;
    
    if (data !== undefined) {
      console[level === 'debug' ? 'log' : level](`${prefix} ${message}`, data);
    } else {
      console[level === 'debug' ? 'log' : level](`${prefix} ${message}`);
    }
  }
  
  /**
   * Log debug message (only in development)
   */
  debug(message: string, data?: unknown) {
    this.log('debug', message, data);
  }
  
  /**
   * Log info message (only in development)
   */
  info(message: string, data?: unknown) {
    this.log('info', message, data);
  }
  
  /**
   * Log warning message (always logged)
   */
  warn(message: string, data?: unknown) {
    this.log('warn', message, data);
  }
  
  /**
   * Log error message (always logged)
   */
  error(message: string, error?: unknown) {
    this.log('error', message, error);
  }
  
  /**
   * Create a logger with a specific context
   * This helps identify which component/module is logging
   * 
   * @param context - The context name (e.g., component name, module name)
   * @returns Logger with context prefix
   * 
   * @example
   * ```typescript
   * const log = logger.context('AlbumColorQueue');
   * log.debug('Component mounted');
   * log.info('Processing albums', { count: 10 });
   * ```
   */
  context(context: string) {
    return {
      debug: (msg: string, data?: unknown) => this.debug(`[${context}] ${msg}`, data),
      info: (msg: string, data?: unknown) => this.info(`[${context}] ${msg}`, data),
      warn: (msg: string, data?: unknown) => this.warn(`[${context}] ${msg}`, data),
      error: (msg: string, err?: unknown) => this.error(`[${context}] ${msg}`, err),
    };
  }
}

/**
 * Default logger instance
 * 
 * @example
 * ```typescript
 * import { logger } from '@/utils/logger';
 * 
 * // Direct usage
 * logger.debug('Debug message');
 * logger.info('Info message', { data: 'value' });
 * logger.warn('Warning message');
 * logger.error('Error message', error);
 * 
 * // With context
 * const log = logger.context('MyComponent');
 * log.debug('Component-specific message');
 * ```
 */
export const logger = new Logger();

