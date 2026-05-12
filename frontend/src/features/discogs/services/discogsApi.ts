import { DiscogsMaster, DiscogsRelease, DiscogsSearchResponse } from '../types';
import { withRetry } from '@/shared/utils/retry';
import { logger } from '@/shared/utils/logger';

const log = logger.context('DiscogsApiClient');

export class DiscogsApiClient {
  private baseUrl: string;
  private defaultTimeout: number;

  constructor(baseUrl: string = '/api/discogs', timeout: number = 10000) {
    this.baseUrl = baseUrl;
    this.defaultTimeout = timeout;
  }

  /**
   * Fetch with timeout support using AbortController
   */
  private async fetchWithTimeout(url: string, options: RequestInit = {}, timeout: number = this.defaultTimeout): Promise<Response> {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeout);

    try {
      const response = await fetch(url, {
        ...options,
        signal: controller.signal
      });
      return response;
    } finally {
      clearTimeout(timeoutId);
    }
  }

  /**
   * Search for albums on Discogs with retry logic
   */
  async search(query: string): Promise<DiscogsSearchResponse> {
    return withRetry(
      async () => {
        log.debug('Searching Discogs', { query });
        
        const response = await this.fetchWithTimeout(
          `${this.baseUrl}?type=search&q=${encodeURIComponent(query)}`
        );
        
        if (!response.ok) {
          const error = new Error(`Search failed: ${response.status}`) as Error & { status: number };
          error.status = response.status;
          throw error;
        }
        
        return response.json();
      },
      {
        maxAttempts: 3,
        delayMs: 1000,
        shouldRetry: (error: unknown) => {
          // Retry on network errors and 5xx errors, but not on 4xx client errors
          if (error instanceof Error && error.name === 'AbortError') return true; // Timeout
          if (typeof error === 'object' && error !== null && 'status' in error) {
            const status = (error as { status: number }).status;
            if (status >= 500) return true; // Server error
            if (status === 429) return true; // Rate limit (with backoff)
          }
          return false;
        },
        onRetry: (error, attempt) => {
          log.warn('Retrying search request', { query, attempt, error });
        }
      }
    );
  }

  /**
   * Get master release data by ID with retry logic
   */
  async getMaster(masterId: number): Promise<DiscogsMaster> {
    return withRetry(
      async () => {
        log.debug('Fetching master release', { masterId });
        
        const response = await this.fetchWithTimeout(
          `${this.baseUrl}?type=master&id=${masterId}`
        );
        
        if (!response.ok) {
          const error = new Error(`Master fetch failed: ${response.status}`) as Error & { status: number };
          error.status = response.status;
          throw error;
        }
        
        return response.json();
      },
      {
        maxAttempts: 3,
        delayMs: 1000,
        shouldRetry: (error: unknown) => {
          if (error instanceof Error && error.name === 'AbortError') return true;
          if (typeof error === 'object' && error !== null && 'status' in error) {
            const status = (error as { status: number }).status;
            if (status >= 500) return true;
            if (status === 429) return true;
          }
          return false;
        },
        onRetry: (error, attempt) => {
          log.warn('Retrying master request', { masterId, attempt, error });
        }
      }
    );
  }

  /**
   * Get release data by ID with retry logic
   */
  async getRelease(releaseId: number): Promise<DiscogsRelease> {
    return withRetry(
      async () => {
        log.debug('Fetching release', { releaseId });
        
        const response = await this.fetchWithTimeout(
          `${this.baseUrl}?type=release&id=${releaseId}`
        );
        
        if (!response.ok) {
          const error = new Error(`Release fetch failed: ${response.status}`) as Error & { status: number };
          error.status = response.status;
          throw error;
        }
        
        return response.json();
      },
      {
        maxAttempts: 3,
        delayMs: 1000,
        shouldRetry: (error: unknown) => {
          if (error instanceof Error && error.name === 'AbortError') return true;
          if (typeof error === 'object' && error !== null && 'status' in error) {
            const status = (error as { status: number }).status;
            if (status >= 500) return true;
            if (status === 429) return true;
          }
          return false;
        },
        onRetry: (error, attempt) => {
          log.warn('Retrying release request', { releaseId, attempt, error });
        }
      }
    );
  }

  /**
   * Get list of locally cached images with retry logic
   */
  async getCachedImageList(): Promise<Array<{ id: string; path: string }>> {
    return withRetry(
      async () => {
        log.debug('Fetching cached image list');
        
        const response = await this.fetchWithTimeout(
          `${this.baseUrl}/image/list`
        );
        
        if (!response.ok) {
          const error = new Error(`Failed to load cached image list: ${response.status}`) as Error & { status: number };
          error.status = response.status;
          throw error;
        }
        
        const json = await response.json();
        return json.images || json;
      },
      {
        maxAttempts: 3,
        delayMs: 500,
        shouldRetry: (error: unknown) => {
          if (error instanceof Error && error.name === 'AbortError') return true;
          if (typeof error === 'object' && error !== null && 'status' in error) {
            const status = (error as { status: number }).status;
            if (status >= 500) return true;
          }
          return false;
        },
        onRetry: (error, attempt) => {
          log.warn('Retrying cached image list request', { attempt, error });
        }
      }
    );
  }
}

// Export a default instance
export const discogsApi = new DiscogsApiClient();

