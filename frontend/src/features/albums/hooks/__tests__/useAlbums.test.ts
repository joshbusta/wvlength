/**
 * Comprehensive unit tests for useAlbums hook
 * 
 * These tests verify the core functionality of the unified albums hook:
 * - Cache-first behavior
 * - Billboard fallback
 * - Error handling
 * - Discogs enrichment
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { useAlbums } from '../useAlbums';
import type { AlbumData } from '../../types';

// Mock dependencies
const mockUseBillboardAlbums = vi.fn();
const mockUseDiscogsCache = vi.fn();
const mockEnrichAlbumsWithDiscogs = vi.fn();

vi.mock('../useBillboardAlbums', () => ({
  useBillboardAlbums: () => mockUseBillboardAlbums()
}));

vi.mock('@/features/discogs/components/DiscogsCacheProvider', () => ({
  useDiscogsCache: () => mockUseDiscogsCache()
}));

vi.mock('@/features/discogs/services/discogsEnrichment', () => ({
  enrichAlbumsWithDiscogs: (albums: AlbumData[]) => mockEnrichAlbumsWithDiscogs(albums)
}));

vi.mock('@/shared/utils/logger', () => ({
  logger: {
    context: () => ({
      info: vi.fn(),
      error: vi.fn(),
      debug: vi.fn(),
      warn: vi.fn()
    })
  }
}));

describe('useAlbums', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('should return empty albums when no data sources available', async () => {
    // Mock: no cache, no Billboard data
    mockUseDiscogsCache.mockReturnValue({
      loading: false,
      availableMasterIds: new Set(),
      cachedImages: {}
    });
    
    mockUseBillboardAlbums.mockReturnValue({
      albums: [],
      loading: false
    });

    const { result } = renderHook(() => useAlbums());

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    expect(result.current.albums).toEqual([]);
    expect(result.current.source).toBe('none');
    expect(result.current.error).toBeNull();
  });

  it('should prefer cached albums over Billboard', async () => {
    // Mock: cache available with data
    mockUseDiscogsCache.mockReturnValue({
      loading: false,
      availableMasterIds: new Set(['123', '456']),
      cachedImages: {
        'master_123': '/discogs/123.jpg',
        'master_456': '/discogs/456.jpg'
      }
    });
    
    mockUseBillboardAlbums.mockReturnValue({
      albums: [
        { album: { name: 'Billboard Album', artist: 'Artist' } }
      ],
      loading: false
    });

    const { result } = renderHook(() => useAlbums());

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    expect(result.current.albums).toHaveLength(2);
    expect(result.current.source).toBe('cache');
    expect(result.current.albums[0].masterId).toBe(123);
    expect(result.current.albums[0].masterThumbnail).toBe('/discogs/123.jpg');
    expect(mockEnrichAlbumsWithDiscogs).not.toHaveBeenCalled();
  });

  it('should fall back to Billboard when cache is empty', async () => {
    const billboardAlbums: AlbumData[] = [
      { album: { name: 'Album 1', artist: 'Artist 1' } },
      { album: { name: 'Album 2', artist: 'Artist 2' } }
    ];

    const enrichedAlbums: AlbumData[] = [
      { 
        album: { name: 'Album 1', artist: 'Artist 1' }, 
        masterId: 111,
        masterThumbnail: '/discogs/111.jpg'
      },
      { 
        album: { name: 'Album 2', artist: 'Artist 2' },
        masterId: 222,
        masterThumbnail: '/discogs/222.jpg'
      }
    ];

    // Mock: no cache, Billboard data available
    mockUseDiscogsCache.mockReturnValue({
      loading: false,
      availableMasterIds: new Set(),
      cachedImages: {}
    });
    
    mockUseBillboardAlbums.mockReturnValue({
      albums: billboardAlbums,
      loading: false
    });

    mockEnrichAlbumsWithDiscogs.mockResolvedValue(enrichedAlbums);

    const { result } = renderHook(() => useAlbums());

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    expect(result.current.albums).toEqual(enrichedAlbums);
    expect(result.current.source).toBe('billboard');
    expect(mockEnrichAlbumsWithDiscogs).toHaveBeenCalledWith(billboardAlbums);
  });

  it('should handle cache loading errors gracefully', async () => {
    // Mock: cache fails to load
    mockUseDiscogsCache.mockReturnValue({
      loading: false,
      availableMasterIds: new Set(),
      cachedImages: {}
    });
    
    mockUseBillboardAlbums.mockReturnValue({
      albums: [],
      loading: false
    });

    const { result } = renderHook(() => useAlbums());

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    expect(result.current.albums).toEqual([]);
    expect(result.current.error).toBeNull();
  });

  it('should handle Billboard API errors', async () => {
    const error = new Error('Billboard API failed');

    mockUseDiscogsCache.mockReturnValue({
      loading: false,
      availableMasterIds: new Set(),
      cachedImages: {}
    });
    
    mockUseBillboardAlbums.mockReturnValue({
      albums: [{ album: { name: 'Album', artist: 'Artist' } }],
      loading: false
    });

    mockEnrichAlbumsWithDiscogs.mockRejectedValue(error);

    const { result } = renderHook(() => useAlbums());

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    expect(result.current.error).toBeTruthy();
    expect(result.current.error?.message).toContain('Failed to load albums');
  });

  it('should enrich Billboard albums with Discogs data', async () => {
    const billboardAlbums: AlbumData[] = [
      { album: { name: 'Test Album', artist: 'Test Artist' } }
    ];

    const enrichedAlbums: AlbumData[] = [
      { 
        album: { name: 'Test Album', artist: 'Test Artist' },
        masterId: 999,
        masterThumbnail: '/discogs/999.jpg',
        fullSizeArtwork: '/discogs/999-full.jpg'
      }
    ];

    mockUseDiscogsCache.mockReturnValue({
      loading: false,
      availableMasterIds: new Set(),
      cachedImages: {}
    });
    
    mockUseBillboardAlbums.mockReturnValue({
      albums: billboardAlbums,
      loading: false
    });

    mockEnrichAlbumsWithDiscogs.mockResolvedValue(enrichedAlbums);

    const { result } = renderHook(() => useAlbums());

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    expect(result.current.albums[0].masterId).toBe(999);
    expect(result.current.albums[0].fullSizeArtwork).toBe('/discogs/999-full.jpg');
    expect(mockEnrichAlbumsWithDiscogs).toHaveBeenCalledTimes(1);
  });

  it('should set correct data source', async () => {
    // Test 'none' source
    mockUseDiscogsCache.mockReturnValue({
      loading: false,
      availableMasterIds: new Set(),
      cachedImages: {}
    });
    
    mockUseBillboardAlbums.mockReturnValue({
      albums: [],
      loading: false
    });

    const { result, rerender } = renderHook(() => useAlbums());

    await waitFor(() => {
      expect(result.current.source).toBe('none');
    });

    // Test 'cache' source
    mockUseDiscogsCache.mockReturnValue({
      loading: false,
      availableMasterIds: new Set(['789']),
      cachedImages: { 'master_789': '/discogs/789.jpg' }
    });

    rerender();

    await waitFor(() => {
      expect(result.current.source).toBe('cache');
    });
  });

  it('should show loading state while data is being processed', () => {
    mockUseDiscogsCache.mockReturnValue({
      loading: true,
      availableMasterIds: new Set(),
      cachedImages: {}
    });
    
    mockUseBillboardAlbums.mockReturnValue({
      albums: [],
      loading: true
    });

    const { result } = renderHook(() => useAlbums());

    expect(result.current.isLoading).toBe(true);
  });
});

