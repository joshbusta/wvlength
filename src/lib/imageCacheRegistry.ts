/**
 * Utilities for working with the Discogs image cache registry.
 * Handles data transformation for cached images.
 * 
 * Note: For fetching the cache list from the API, use discogsApi.getCachedImageList()
 * Note: For path construction, use functions from lib/discogsCache
 */

import { 
  getDiscogsImageUrl, 
  extractIdFromFilename, 
  isThumbnailFilename 
} from './discogsCache';

export interface CacheEntry {
  id: string;
  path: string;
}

export interface SeparatedCacheData {
  masterIds: Set<string>;
  thumbIds: Set<string>;
}

/**
 * Separates cache entries into master releases and thumbnails
 * Uses utilities from discogsCache for consistent ID handling
 */
export function separateCacheEntries(entries: CacheEntry[]): SeparatedCacheData {
  const masterIds = new Set<string>();
  const thumbIds = new Set<string>();
  
  for (const item of entries) {
    if (isThumbnailFilename(item.id)) {
      thumbIds.add(extractIdFromFilename(item.id));
    } else {
      masterIds.add(extractIdFromFilename(item.id));
    }
  }
  
  return { masterIds, thumbIds };
}

/**
 * Builds a map of cache keys to local paths
 */
export function buildCachePathMap(
  masterIds: Set<string>, 
  thumbIds: Set<string>
): Record<string, string> {
  const images: Record<string, string> = {};
  
  masterIds.forEach((id) => {
    images[`master_${id}`] = getDiscogsImageUrl(id, 'master');
  });
  
  thumbIds.forEach((id) => {
    images[`thumb_${id}`] = getDiscogsImageUrl(id, 'thumb');
  });
  
  return images;
}
