/**
 * Discogs enrichment service
 * Provides async functions to enrich album data with Discogs information
 */

import { Album, AlbumData } from '@/features/albums/types';
import { discogsApi } from './discogsApi';
import { cacheDiscogsImage, shouldCacheImage, isImageCached } from './imageCache';
import { clientCache } from './discogsCache';
import { logger } from '@/shared/utils/logger';

const log = logger.context('DiscogsEnrichment');

/**
 * Enriches an album with Discogs data (master ID, thumbnail, full-size artwork)
 * @param album - The album to enrich
 * @returns Promise resolving to enriched album data
 */
export async function enrichAlbumWithDiscogs(album: Album): Promise<AlbumData> {
  try {
    // Search for the album on Discogs
    const query = `${album.name}, ${album.artist}`;
    const searchResults = await discogsApi.search(query);
    const results = searchResults.results || [];

    // If no results found, return album without enrichment
    if (results.length === 0) {
      log.debug('No Discogs results found', { artist: album.artist, name: album.name });
      return { album };
    }

    // Get the first result
    const firstResult = results[0];
    const masterId = firstResult?.id;
    const masterThumbnail = firstResult?.thumb || firstResult?.cover_image;

    // Try to get full-size artwork from master data
    let fullSizeArtwork: string | undefined;
    try {
      const masterData = await discogsApi.getMaster(masterId);
      if (masterData?.images && masterData.images.length > 0) {
        const primaryImage = masterData.images.find(img => img.type === 'primary') || masterData.images[0];
        fullSizeArtwork = primaryImage.uri;
      }
    } catch (error) {
      log.warn('Failed to fetch master data', { masterId, error });
      // Continue with just the thumbnail if master fetch fails
    }

    // Cache the images locally so they can be used for color extraction
    let cachedFullSizeArtwork: string | undefined;
    let cachedThumbnail: string | undefined;

    // Cache full-size artwork if available
    if (fullSizeArtwork && shouldCacheImage(fullSizeArtwork)) {
      // Check if already cached first to avoid redundant API calls
      const alreadyCached = await isImageCached(masterId);
      
      if (alreadyCached) {
        log.debug('Full-size artwork already cached', { masterId });
        cachedFullSizeArtwork = clientCache.getImageUrl(masterId, 'master');
      } else {
        try {
          log.debug('Caching full-size artwork', { masterId, url: fullSizeArtwork });
          const result = await cacheDiscogsImage(fullSizeArtwork, masterId);
          cachedFullSizeArtwork = result.localPath;
          log.info('Cached full-size artwork', { masterId, localPath: result.localPath });
        } catch (error) {
          log.warn('Failed to cache full-size artwork', { masterId, error });
          // Fall back to original URL if caching fails
          cachedFullSizeArtwork = fullSizeArtwork;
        }
      }
    }

    // Cache thumbnail if available and different from full-size
    if (masterThumbnail && shouldCacheImage(masterThumbnail) && masterThumbnail !== fullSizeArtwork) {
      const thumbId = `${masterId}_thumb`;
      const thumbAlreadyCached = await isImageCached(thumbId);
      
      if (thumbAlreadyCached) {
        log.debug('Thumbnail already cached', { masterId });
        cachedThumbnail = clientCache.getImageUrl(thumbId, 'master');
      } else {
        try {
          log.debug('Caching thumbnail', { masterId, url: masterThumbnail });
          const result = await cacheDiscogsImage(masterThumbnail, thumbId);
          cachedThumbnail = result.localPath;
          log.info('Cached thumbnail', { masterId, localPath: result.localPath });
        } catch (error) {
          log.warn('Failed to cache thumbnail', { masterId, error });
          // Fall back to original URL if caching fails
          cachedThumbnail = masterThumbnail;
        }
      }
    }

    return {
      album,
      masterId,
      masterThumbnail: cachedThumbnail || masterThumbnail,
      fullSizeArtwork: cachedFullSizeArtwork || fullSizeArtwork
    };
  } catch (error) {
    log.error('Error enriching album', { artist: album.artist, name: album.name, error });
    // Return album without enrichment on error
    return { album };
  }
}

/**
 * Enriches multiple albums with Discogs data in parallel
 * @param albums - Array of albums to enrich
 * @returns Promise resolving to array of enriched album data
 */
export async function enrichAlbumsWithDiscogs(albums: Album[]): Promise<AlbumData[]> {
  return Promise.all(albums.map(album => enrichAlbumWithDiscogs(album)));
}

