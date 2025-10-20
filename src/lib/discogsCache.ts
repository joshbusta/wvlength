/**
 * Central configuration and utilities for Discogs image caching.
 * All path construction and directory configuration in one place.
 */

import path from 'path';

/**
 * Configuration constants for Discogs cache
 */
export const DISCOGS_CACHE_CONFIG = {
  /** Public URL path prefix for cached images */
  PUBLIC_PATH: '/discogs',
  
  /** Directory name within public folder */
  DIR_NAME: 'discogs',
  
  /** Default image format */
  IMAGE_EXT: '.jpg',
} as const;

/**
 * Server-side: Get the absolute filesystem path to the cache directory
 * Only use in Node.js/API routes (uses process.cwd())
 */
export function getDiscogsCacheDir(): string {
  return path.join(process.cwd(), 'public', DISCOGS_CACHE_CONFIG.DIR_NAME);
}

/**
 * Server-side: Get the absolute filesystem path for a cached image
 * Only use in Node.js/API routes
 */
export function getDiscogsCacheFilePath(id: string | number): string {
  return path.join(getDiscogsCacheDir(), `${id}${DISCOGS_CACHE_CONFIG.IMAGE_EXT}`);
}

/**
 * Client/Server: Get the public URL path for a cached image
 * Works in both browser and Node.js contexts
 */
export function getDiscogsImageUrl(id: string | number, type: 'master' | 'thumb' = 'master'): string {
  const prefix = type === 'thumb' ? 'thumb_' : '';
  return `${DISCOGS_CACHE_CONFIG.PUBLIC_PATH}/${prefix}${id}${DISCOGS_CACHE_CONFIG.IMAGE_EXT}`;
}

/**
 * Client/Server: Check if a URL is a locally cached Discogs image
 */
export function isLocalDiscogsImage(url: string): boolean {
  return url.startsWith(DISCOGS_CACHE_CONFIG.PUBLIC_PATH);
}

/**
 * Extract the ID from a Discogs cache filename
 * Example: "12345.jpg" -> "12345", "thumb_12345.jpg" -> "12345"
 */
export function extractIdFromFilename(filename: string): string {
  return filename
    .replace(/^thumb_/, '')
    .replace(new RegExp(`\\${DISCOGS_CACHE_CONFIG.IMAGE_EXT}$`, 'i'), '');
}

/**
 * Check if a filename is a thumbnail based on prefix
 */
export function isThumbnailFilename(filename: string): boolean {
  return filename.startsWith('thumb_');
}

