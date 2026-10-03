/**
 * Utility functions for downloading and caching Discogs images locally.
 * 
 * Note: For checking if images exist in cache or retrieving cached paths,
 * use DiscogsCacheProvider and useDiscogsCache() hook instead.
 */

import { clientCache } from './discogsCache';
import { logger } from '@/shared/utils/logger';

const log = logger.context('ImageCache');

export interface CachedImageResult {
  /** Local `/discogs/...` path when cached on disk; on Vercel, same as `remoteUrl`. */
  localPath: string;
  cached: boolean;
  fallbackUrl?: string;
  /** Set when the API skipped filesystem cache (Vercel); load this URL directly. */
  remoteUrl?: string;
  useRemote?: boolean;
}

/**
 * Downloads and caches a Discogs image locally via the API.
 * 
 * Note: After successfully caching an image, you should register it with
 * DiscogsCacheProvider using `addCachedMaster()` so other components can
 * discover it.
 * 
 * @param imageUrl - The original Discogs image URL
 * @param id - Unique identifier for the image (usually master ID)
 * @returns Promise with local path and cache status
 */
export async function cacheDiscogsImage(
  imageUrl: string, 
  id: number | string
): Promise<CachedImageResult> {
  log.debug('cacheDiscogsImage called', { imageUrl, id });
  
  // Note: Caller should check DiscogsCacheProvider.existsMaster() before calling this
  // to avoid redundant cache checks. This function assumes the image needs to be downloaded.
  
  try {
    const apiUrl = `/api/discogs/image?url=${encodeURIComponent(imageUrl)}&id=${id}`;
    log.debug('Calling API to cache image', { apiUrl });
    
    const response = await fetch(apiUrl);
    
    if (!response.ok) {
      const errorData = await response.json();
      log.error('API error', errorData);
      throw new Error(errorData.error || 'Failed to cache image');
    }
    
    const result = (await response.json()) as CachedImageResult;
    log.debug('Cache result', result);

    if (result.useRemote && result.remoteUrl) {
      return {
        localPath: result.remoteUrl,
        remoteUrl: result.remoteUrl,
        useRemote: true,
        cached: false,
      };
    }

    return result;
  } catch (error) {
    log.error('Error caching image', error);
    // Return fallback to original URL if caching fails
    return {
      localPath: imageUrl,
      cached: false,
      fallbackUrl: imageUrl
    };
  }
}

/**
 * Checks if an image URL should be cached based on common patterns.
 * Only caches images from Discogs CDN domains.
 * 
 * @param imageUrl - The image URL to check
 * @returns True if the image should be cached
 */
export function shouldCacheImage(imageUrl: string): boolean {
  const result = imageUrl.includes('discogs.com') && 
         (imageUrl.includes('images') || imageUrl.includes('img-a') || imageUrl.includes('i.discogs.com'));
  log.debug('shouldCacheImage check', { imageUrl, result });
  return result;
}

/**
 * Checks if an image is already cached by attempting to verify its existence.
 * This is a client-side check that attempts to HEAD request the local path.
 * 
 * @param id - The master/thumb ID to check
 * @returns Promise that resolves to true if cached, false otherwise
 */
export async function isImageCached(id: string | number): Promise<boolean> {
  try {
    const localPath = clientCache.getImageUrl(id, 'master');
    // Use HEAD request to check if the image exists without downloading it
    const response = await fetch(localPath, { method: 'HEAD' });
    return response.ok;
  } catch {
    return false;
  }
}

