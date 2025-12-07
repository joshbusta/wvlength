import { useState, useEffect, useCallback, useRef } from 'react';
import { Album } from '../types';
import { fetchBillboard200, getSampleAlbums } from '../services/billboard';
import { logger } from '@/shared/utils/logger';

const log = logger.context('BillboardAlbums');

export interface UseBillboardAlbumsResult {
  albums: Album[];
  loading: boolean;
  error: string | null;
  refetch: () => void;
}

/**
 * Hook to fetch Billboard 200 top albums with fallback to sample data
 * @param limit - Number of albums to fetch (default: 10)
 * @param enabled - Whether to fetch albums (default: true). Set to false to skip fetching.
 * @returns Object containing albums, loading state, error state, and refetch function
 */
export function useBillboardAlbums(limit: number = 10, enabled: boolean = true): UseBillboardAlbumsResult {
  const [albums, setAlbums] = useState<Album[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const didFetchRef = useRef(false);

  const fetchAlbums = useCallback(async () => {
    setLoading(true);
    setError(null);
    
    try {
      const fetchedAlbums = await fetchBillboard200(limit);
      setAlbums(fetchedAlbums.length > 0 ? fetchedAlbums : getSampleAlbums());
    } catch (err: unknown) {
      log.error('Failed to fetch Billboard 200. Using sample data', err);
      setError(err instanceof Error ? err.message : 'Failed to fetch Billboard data');
      setAlbums(getSampleAlbums());
    } finally {
      setLoading(false);
    }
  }, [limit]);

  const refetch = useCallback(() => {
    didFetchRef.current = false;
    fetchAlbums();
  }, [fetchAlbums]);

  useEffect(() => {
    if (!enabled) {
      log.debug('Billboard fetch disabled (cache available)');
      return;
    }
    if (didFetchRef.current) return; // strict-mode guard
    didFetchRef.current = true;
    log.info('Billboard fetch enabled (cache empty)');
    fetchAlbums();
  }, [fetchAlbums, enabled]);

  return {
    albums,
    loading,
    error,
    refetch
  };
}
