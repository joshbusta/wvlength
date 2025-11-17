/**
 * Unified Discogs Cache Service
 * Central location for all cache-related logic, utilities, and configuration
 */

import path from 'path';

/**
 * Cache configuration constants
 */
export const CACHE_CONFIG = {
  /** Public URL path prefix for cached images */
  PUBLIC_PATH: '/discogs',
  
  /** Directory name within public folder */
  DIR_NAME: 'discogs',
  
  /** Default image format */
  IMAGE_EXT: '.jpg',
} as const;

/**
 * Cache entry interface for tracking cached images
 */
export interface CacheEntry {
  id: string;
  path: string;
}

/**
 * Separated cache data for masters and thumbnails
 */
export interface SeparatedCacheData {
  masterIds: Set<string>;
  thumbIds: Set<string>;
}

/**
 * Server-side cache functions (Node.js/API routes only)
 */
export const serverCache = {
  /**
   * Get the absolute filesystem path to the cache directory
   * Only use in Node.js/API routes (uses process.cwd())
   */
  getCacheDir(): string {
    return path.join(process.cwd(), 'public', CACHE_CONFIG.DIR_NAME);
  },

  /**
   * Get the absolute filesystem path for a cached image
   * Only use in Node.js/API routes
   */
  getFilePath(id: string | number): string {
    return path.join(this.getCacheDir(), `${id}${CACHE_CONFIG.IMAGE_EXT}`);
  },
};

/**
 * Client-side cache functions (works in browser and Node.js)
 */
export const clientCache = {
  /**
   * Get the public URL path for a cached image
   * Works in both browser and Node.js contexts
   */
  getImageUrl(id: string | number, type: 'master' | 'thumb' = 'master'): string {
    const prefix = type === 'thumb' ? 'thumb_' : '';
    return `${CACHE_CONFIG.PUBLIC_PATH}/${prefix}${id}${CACHE_CONFIG.IMAGE_EXT}`;
  },

  /**
   * Check if a URL is a locally cached Discogs image
   */
  isLocalImage(url: string): boolean {
    return url.startsWith(CACHE_CONFIG.PUBLIC_PATH);
  },
};

/**
 * Shared cache utilities (works everywhere)
 */
export const cacheUtils = {
  /**
   * Extract the ID from a Discogs cache filename
   * Example: "12345.jpg" -> "12345", "thumb_12345.jpg" -> "12345"
   */
  extractId(filename: string): string {
    return filename
      .replace(/^thumb_/, '')
      .replace(new RegExp(`\\${CACHE_CONFIG.IMAGE_EXT}$`, 'i'), '');
  },

  /**
   * Check if a filename is a thumbnail based on prefix
   */
  isThumbnail(filename: string): boolean {
    return filename.startsWith('thumb_');
  },

  /**
   * Separates cache entries into master releases and thumbnails
   */
  separateEntries(entries: CacheEntry[]): SeparatedCacheData {
    const masterIds = new Set<string>();
    const thumbIds = new Set<string>();
    
    for (const item of entries) {
      if (this.isThumbnail(item.id)) {
        thumbIds.add(this.extractId(item.id));
      } else {
        masterIds.add(this.extractId(item.id));
      }
    }
    
    return { masterIds, thumbIds };
  },

  /**
   * Builds a map of cache keys to local paths for quick lookup
   */
  buildCachePathMap(masterIds: Set<string>, thumbIds: Set<string>): Record<string, string> {
    const images: Record<string, string> = {};
    
    masterIds.forEach((id) => {
      images[`master_${id}`] = clientCache.getImageUrl(id, 'master');
    });
    
    thumbIds.forEach((id) => {
      images[`thumb_${id}`] = clientCache.getImageUrl(id, 'thumb');
    });
    
    return images;
  },
};

