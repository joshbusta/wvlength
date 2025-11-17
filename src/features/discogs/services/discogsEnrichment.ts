/**
 * Discogs enrichment service
 * Provides async functions to enrich album data with Discogs information
 */

import { Album, AlbumData } from '@/features/albums/types';
import { discogsApi } from './discogsApi';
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

    return {
      album,
      masterId,
      masterThumbnail,
      fullSizeArtwork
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

