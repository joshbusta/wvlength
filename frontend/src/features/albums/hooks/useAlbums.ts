import { useState, useEffect } from 'react';
import { useBillboardAlbums } from './useBillboardAlbums';
import { useDiscogsCache } from '@/features/discogs/components/DiscogsCacheProvider';
import { enrichAlbumsWithDiscogs } from '@/features/discogs/services/discogsEnrichment';
import type { AlbumData } from '../types';
import { logger } from '@/shared/utils/logger';

const log = logger.context('useAlbums');

export interface UseAlbumsResult {
  albums: AlbumData[];
  isLoading: boolean;
  error: Error | null;
  source: 'cache' | 'billboard' | 'none';
}

/**
 * Unified hook for fetching albums.
 * Prefers cached albums, falls back to Billboard + Discogs enrichment.
 * 
 * @returns Object with albums, loading state, error, and data source
 */
export function useAlbums(): UseAlbumsResult {
  const [albums, setAlbums] = useState<AlbumData[]>([]);
  const [error, setError] = useState<Error | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  
  // Try to load from cache first
  const { loading: cacheLoading, availableMasterIds, cachedImages } = useDiscogsCache();
  
  // Determine if we should fetch Billboard albums (only when cache is empty)
  const hasCachedImages = availableMasterIds.size > 0;
  const shouldFetchBillboard = !cacheLoading && !hasCachedImages;
  
  // Fallback to Billboard albums (only enabled when cache is empty)
  const { 
    albums: billboardAlbums, 
    loading: isBillboardLoading 
  } = useBillboardAlbums(10, shouldFetchBillboard);
  
  // Determine which source to use
  const usingCache = !cacheLoading && hasCachedImages;
  const usingBillboard = !usingCache && !isBillboardLoading && billboardAlbums.length > 0;
  
  const isLoading = cacheLoading || isBillboardLoading || isProcessing;
  
  useEffect(() => {
    async function loadAlbums() {
      try {
        setIsProcessing(true);
        
        if (usingCache) {
          // Use cached albums directly
          const albumsFromCache: AlbumData[] = Array.from(availableMasterIds).map((id) => {
            const masterId = Number(id);
            const imagePath = cachedImages[`master_${id}`];
            return {
              album: { name: id, artist: 'Discogs Cache' },
              masterId: masterId || undefined,
              masterThumbnail: imagePath,
              fullSizeArtwork: imagePath
            };
          });
          
          log.info('Loaded albums from cache', { count: albumsFromCache.length });
          setAlbums(albumsFromCache);
        } else if (usingBillboard) {
          // Enrich Billboard albums with Discogs data
          log.info('Enriching Billboard albums with Discogs data', { count: billboardAlbums.length });
          const enriched = await enrichAlbumsWithDiscogs(billboardAlbums);
          setAlbums(enriched);
        }
      } catch (err) {
        log.error('Failed to load albums', err);
        setError(err instanceof Error ? err : new Error('Failed to load albums'));
      } finally {
        setIsProcessing(false);
      }
    }
    
    if (!cacheLoading && !isBillboardLoading) {
      loadAlbums();
    }
  }, [usingCache, usingBillboard, availableMasterIds, cachedImages, billboardAlbums, cacheLoading, isBillboardLoading]);
  
  const source: 'cache' | 'billboard' | 'none' = usingCache ? 'cache' : (usingBillboard ? 'billboard' : 'none');
  
  return {
    albums,
    isLoading,
    error,
    source
  };
}

