/**
 * Utility functions for downloading and caching Discogs images locally.
 * 
 * Note: For checking if images exist in cache or retrieving cached paths,
 * use DiscogsCacheProvider and useDiscogsCache() hook instead.
 */

import { getDiscogsImageUrl } from './discogsCache';

export interface CachedImageResult {
  localPath: string;
  cached: boolean;
  fallbackUrl?: string;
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
  console.log('cacheDiscogsImage called with:', { imageUrl, id });
  
  // Note: Caller should check DiscogsCacheProvider.existsMaster() before calling this
  // to avoid redundant cache checks. This function assumes the image needs to be downloaded.
  
  try {
    const apiUrl = `/api/discogs/image?url=${encodeURIComponent(imageUrl)}&id=${id}`;
    console.log('Calling API to cache image:', apiUrl);
    
    const response = await fetch(apiUrl);
    
    if (!response.ok) {
      const errorData = await response.json();
      console.error('API error:', errorData);
      throw new Error(errorData.error || 'Failed to cache image');
    }
    
    const result = await response.json();
    console.log('Cache result:', result);
    return result;
  } catch (error) {
    console.error('Error caching image:', error);
    // Return fallback to original URL if caching fails
    const localPath = getDiscogsImageUrl(id, 'master');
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
  console.log('shouldCacheImage check:', { imageUrl, result });
  return result;
}

