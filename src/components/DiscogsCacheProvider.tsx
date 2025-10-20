/**
 * DiscogsCacheProvider
 * 
 * Provides a global cache of locally available Discogs album images.
 * Fetches a list of cached images on mount and makes them available
 * throughout the app via React Context.
 * 
 * This component focuses on state management and providing cache data.
 * Business logic is delegated to lib/imageCacheRegistry.
 */
'use client';

import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { discogsApi } from '../lib/discogsApi';
import { 
  separateCacheEntries, 
  buildCachePathMap
} from '../lib/imageCacheRegistry';
import { getDiscogsImageUrl } from '../lib/discogsCache';

/**
 * Context value containing cached Discogs image data and utility methods.
 */
interface DiscogsCacheContextValue {
  loading: boolean;
  error: string | null;
  availableMasterIds: Set<string>;
  availableThumbIds: Set<string>;
  cachedImages: { [key: string]: string };
  existsMaster: (id: number | string) => boolean;
  existsThumb: (id: number | string) => boolean;
  /** Add a newly cached master image to the cache registry */
  addCachedMaster: (id: number | string, path: string) => void;
  /** Add a newly cached thumbnail to the cache registry */
  addCachedThumb: (id: number | string, path: string) => void;
  /** Get the local path for a cached image, constructing it if the ID exists */
  getCachedPath: (id: number | string, type: 'master' | 'thumb') => string | null;
}

const DiscogsCacheContext = createContext<DiscogsCacheContextValue | undefined>(undefined);

/**
 * Provider component that fetches and caches the list of available Discogs images.
 * 
 * On mount, fetches the list from `/api/discogs/image/list` and separates master
 * releases from thumbnails based on filename prefix.
 * 
 * @param children - React children to wrap with the cache context
 */
export const DiscogsCacheProvider = ({ children }: { children: React.ReactNode }) => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [availableMasterIds, setAvailableMasterIds] = useState<Set<string>>(new Set());
  const [availableThumbIds, setAvailableThumbIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    let isMounted = true;
    const loadList = async () => {
      setLoading(true);
      setError(null);
      try {
        // Fetch cached image list via discogsApi
        const entries = await discogsApi.getCachedImageList();
        if (!isMounted) return;
        
        // Separate into masters and thumbnails
        const { masterIds, thumbIds } = separateCacheEntries(entries);
        setAvailableMasterIds(masterIds);
        setAvailableThumbIds(thumbIds);
      } catch (e) {
        if (!isMounted) return;
        setError(e instanceof Error ? e.message : 'Unknown error loading discogs cache list');
      } finally {
        if (isMounted) setLoading(false);
      }
    };
    loadList();
    // Cleanup function to prevent state updates after unmount
    return () => { isMounted = false; };
  }, []);

  // Build a map of image keys to their local paths for quick lookup
  const cachedImages = useMemo(
    () => buildCachePathMap(availableMasterIds, availableThumbIds),
    [availableMasterIds, availableThumbIds]
  );

  // Methods to dynamically add newly cached images
  const addCachedMaster = useMemo(() => (id: number | string, path: string) => {
    const idStr = String(id);
    setAvailableMasterIds(prev => {
      if (prev.has(idStr)) return prev;
      const next = new Set(prev);
      next.add(idStr);
      return next;
    });
  }, []);

  const addCachedThumb = useMemo(() => (id: number | string, path: string) => {
    const idStr = String(id);
    setAvailableThumbIds(prev => {
      if (prev.has(idStr)) return prev;
      const next = new Set(prev);
      next.add(idStr);
      return next;
    });
  }, []);

  const getCachedPathHelper = useMemo(() => (id: number | string, type: 'master' | 'thumb'): string | null => {
    const cacheKey = `${type}_${id}`;
    // Only return path if the ID exists in our cache
    if (type === 'master' && !availableMasterIds.has(String(id))) return null;
    if (type === 'thumb' && !availableThumbIds.has(String(id))) return null;
    return getDiscogsImageUrl(id, type);
  }, [availableMasterIds, availableThumbIds]);

  // Memoize context value to prevent unnecessary re-renders
  const value: DiscogsCacheContextValue = useMemo(() => ({
    loading,
    error,
    availableMasterIds,
    availableThumbIds,
    cachedImages,
    existsMaster: (id: number | string) => availableMasterIds.has(String(id)),
    existsThumb: (id: number | string) => availableThumbIds.has(String(id)),
    addCachedMaster,
    addCachedThumb,
    getCachedPath: getCachedPathHelper,
  }), [loading, error, availableMasterIds, availableThumbIds, cachedImages, addCachedMaster, addCachedThumb, getCachedPathHelper]);

  return (
    <DiscogsCacheContext.Provider value={value}>
      {children}
    </DiscogsCacheContext.Provider>
  );
};

/**
 * Hook to access the Discogs image cache from any component.
 * 
 * Must be used within a DiscogsCacheProvider.
 * 
 * @returns The cache context value with loading state, available IDs, and utility methods
 * @throws Error if used outside of a DiscogsCacheProvider
 * 
 * @example
 * ```tsx
 * const { existsMaster, cachedImages, loading } = useDiscogsCache();
 * if (!loading && existsMaster(123456)) {
 *   return <img src={cachedImages['master_123456']} />;
 * }
 * ```
 */
export const useDiscogsCache = (): DiscogsCacheContextValue => {
  const ctx = useContext(DiscogsCacheContext);
  if (!ctx) {
    throw new Error('useDiscogsCache must be used within a DiscogsCacheProvider');
  }
  return ctx;
};


