/**
 * Comprehensive unit tests for useAlbumColors hook
 * 
 * These tests verify the color processing functionality:
 * - Color extraction from album images
 * - Queue generation
 * - Error handling
 * - Active item management
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import { useAlbumColors } from '../useAlbumColors';
import type { AlbumData } from '../../types';

// Mock dependencies
const mockProcessAlbumImage = vi.fn();

vi.mock('../../services/colorExtraction', () => ({
  processAlbumImage: (options: unknown) => mockProcessAlbumImage(options)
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

describe('useAlbumColors', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('should return empty queue for empty albums', async () => {
    // Stable reference: inline [] would re-create each render and loop with useEffect([albums])
    const emptyAlbums: AlbumData[] = [];
    const { result } = renderHook(() => useAlbumColors(emptyAlbums));

    await waitFor(() => {
      expect(result.current.isProcessing).toBe(false);
    });

    expect(result.current.queue).toEqual([]);
    expect(result.current.activeItem).toBeNull();
  });

  it('should process albums and extract colors', async () => {
    const albums: AlbumData[] = [
      {
        album: { name: 'Album 1', artist: 'Artist 1' },
        fullSizeArtwork: '/images/album1.jpg'
      },
      {
        album: { name: 'Album 2', artist: 'Artist 2' },
        masterThumbnail: '/images/album2.jpg'
      }
    ];

    mockProcessAlbumImage
      .mockResolvedValueOnce({
        color: '#FF0000',
        imageUrl: '/images/album1.jpg',
        method: 'extracted'
      })
      .mockResolvedValueOnce({
        color: '#00FF00',
        imageUrl: '/images/album2.jpg',
        method: 'extracted'
      });

    const { result } = renderHook(() => useAlbumColors(albums));

    await waitFor(() => {
      expect(result.current.isProcessing).toBe(false);
    });

    expect(result.current.queue).toHaveLength(2);
    expect(result.current.queue[0]).toEqual({
      color: '#FF0000',
      albumArt: '/images/album1.jpg'
    });
    expect(result.current.queue[1]).toEqual({
      color: '#00FF00',
      albumArt: '/images/album2.jpg'
    });
    expect(mockProcessAlbumImage).toHaveBeenCalledTimes(2);
  });

  it('should set first item as active when queue is generated', async () => {
    const albums: AlbumData[] = [
      {
        album: { name: 'Test Album', artist: 'Test Artist' },
        fullSizeArtwork: '/images/test.jpg'
      }
    ];

    mockProcessAlbumImage.mockResolvedValue({
      color: '#0000FF',
      imageUrl: '/images/test.jpg',
      method: 'extracted'
    });

    const { result } = renderHook(() => useAlbumColors(albums));

    await waitFor(() => {
      expect(result.current.isProcessing).toBe(false);
    });

    expect(result.current.activeItem).toEqual({
      color: '#0000FF',
      albumArt: '/images/test.jpg'
    });
  });

  it('should skip albums with missing artwork', async () => {
    const albums: AlbumData[] = [
      {
        album: { name: 'No Artwork', artist: 'Artist' }
        // No fullSizeArtwork or masterThumbnail
      }
    ];

    const { result } = renderHook(() => useAlbumColors(albums));

    await waitFor(() => {
      expect(result.current.isProcessing).toBe(false);
    });

    expect(mockProcessAlbumImage).not.toHaveBeenCalled();
    expect(result.current.queue).toEqual([]);
    expect(result.current.activeItem).toBeNull();
  });

  it('should handle color extraction errors gracefully', async () => {
    const albums: AlbumData[] = [
      {
        album: { name: 'Error Album', artist: 'Artist' },
        fullSizeArtwork: '/images/error.jpg'
      }
    ];

    mockProcessAlbumImage.mockRejectedValue(new Error('Extraction failed'));

    const { result } = renderHook(() => useAlbumColors(albums));

    await waitFor(() => {
      expect(result.current.isProcessing).toBe(false);
    });

    // Should clear queue on error
    expect(result.current.queue).toEqual([]);
    expect(result.current.activeItem).toBeNull();
  });

  it('should process multiple albums in sequence', async () => {
    const albums: AlbumData[] = [
      { album: { name: 'Album 1', artist: 'Artist 1' }, fullSizeArtwork: '/1.jpg' },
      { album: { name: 'Album 2', artist: 'Artist 2' }, fullSizeArtwork: '/2.jpg' },
      { album: { name: 'Album 3', artist: 'Artist 3' }, fullSizeArtwork: '/3.jpg' }
    ];

    mockProcessAlbumImage
      .mockResolvedValueOnce({ color: '#FF0000', imageUrl: '/1.jpg', method: 'extracted' })
      .mockResolvedValueOnce({ color: '#00FF00', imageUrl: '/2.jpg', method: 'extracted' })
      .mockResolvedValueOnce({ color: '#0000FF', imageUrl: '/3.jpg', method: 'extracted' });

    const { result } = renderHook(() => useAlbumColors(albums));

    await waitFor(() => {
      expect(result.current.isProcessing).toBe(false);
    });

    expect(result.current.queue).toHaveLength(3);
    expect(mockProcessAlbumImage).toHaveBeenCalledTimes(3);
  });

  it('should clear queue when albums array is empty', async () => {
    const albums: AlbumData[] = [
      { album: { name: 'Album', artist: 'Artist' }, fullSizeArtwork: '/test.jpg' }
    ];

    mockProcessAlbumImage.mockResolvedValue({
      color: '#FF0000',
      imageUrl: '/test.jpg',
      method: 'extracted'
    });

    const { result, rerender } = renderHook(
      ({ albums }) => useAlbumColors(albums),
      { initialProps: { albums } }
    );

    await waitFor(() => {
      expect(result.current.queue).toHaveLength(1);
    });

    // Update with empty albums (stable reference)
    const emptyAlbums: AlbumData[] = [];
    rerender({ albums: emptyAlbums });

    await waitFor(() => {
      expect(result.current.queue).toEqual([]);
      expect(result.current.activeItem).toBeNull();
    });
  });

  it('should prefer fullSizeArtwork over masterThumbnail', async () => {
    const albums: AlbumData[] = [
      {
        album: { name: 'Album', artist: 'Artist' },
        fullSizeArtwork: '/full.jpg',
        masterThumbnail: '/thumb.jpg'
      }
    ];

    mockProcessAlbumImage.mockResolvedValue({
      color: '#FF0000',
      imageUrl: '/full.jpg',
      method: 'extracted'
    });

    renderHook(() => useAlbumColors(albums));

    await waitFor(() => {
      expect(mockProcessAlbumImage).toHaveBeenCalledWith({
        imageUrl: '/full.jpg',
        albumName: 'Album',
        fallbackColor: '#808080'
      });
    });
  });

  it('should allow manual setting of active item', async () => {
    const albums: AlbumData[] = [
      { album: { name: 'Album 1', artist: 'Artist' }, fullSizeArtwork: '/1.jpg' },
      { album: { name: 'Album 2', artist: 'Artist' }, fullSizeArtwork: '/2.jpg' }
    ];

    mockProcessAlbumImage
      .mockResolvedValueOnce({ color: '#FF0000', imageUrl: '/1.jpg', method: 'extracted' })
      .mockResolvedValueOnce({ color: '#00FF00', imageUrl: '/2.jpg', method: 'extracted' });

    const { result } = renderHook(() => useAlbumColors(albums));

    await waitFor(() => {
      expect(result.current.isProcessing).toBe(false);
    });

    // Initially first item is active
    expect(result.current.activeItem?.color).toBe('#FF0000');

    // Manually set second item as active
    const secondItem = result.current.queue[1];
    act(() => {
      result.current.setActiveItem(secondItem);
    });

    expect(result.current.activeItem).toEqual(secondItem);
    expect(result.current.activeItem?.color).toBe('#00FF00');
  });

  it('should show processing state during color extraction', () => {
    const albums: AlbumData[] = [
      { album: { name: 'Album', artist: 'Artist' }, fullSizeArtwork: '/test.jpg' }
    ];

    mockProcessAlbumImage.mockImplementation(() => 
      new Promise(resolve => setTimeout(() => resolve({
        color: '#FF0000',
        imageUrl: '/test.jpg',
        method: 'extracted'
      }), 100))
    );

    const { result } = renderHook(() => useAlbumColors(albums));

    // Should be processing immediately
    expect(result.current.isProcessing).toBe(true);
    expect(result.current.queue).toEqual([]);
  });
});

