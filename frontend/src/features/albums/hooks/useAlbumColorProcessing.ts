import { useState, useCallback } from 'react';
import { QueueItem } from '@/shared/lib/color/sorting';
import { processAlbumImage } from '../services/colorExtraction';
import { AlbumData } from '../types';
import { logger } from '@/shared/utils/logger';

const log = logger.context('AlbumColorProcessing');

export function useAlbumColorProcessing() {
  const [colorQueue, setColorQueue] = useState<QueueItem[]>([]);
  const [activeItem, setActiveItem] = useState<QueueItem | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [processedAlbums, setProcessedAlbums] = useState<Set<string>>(new Set());

  const processAlbums = useCallback(async (albums: AlbumData[]) => {
    log.debug('Processing albums', { albums: albums.map(a => `${a.album.artist} - ${a.album.name}`) });
    const queueItems: QueueItem[] = [];
    
    // Process each album to extract or generate dominant colors
    for (const albumInfo of albums) {
      try {
        log.debug('Processing album info', albumInfo);
        // Use the full-size artwork if available, otherwise fallback to thumbnail
        const imageUrl = albumInfo.fullSizeArtwork || albumInfo.masterThumbnail;
        
        // Skip albums without artwork
        if (!imageUrl) {
          log.warn('Album has no artwork, skipping', { albumName: albumInfo.album.name });
          continue;
        }
        
        // Process the album image using the new colorProcessing module
        const result = await processAlbumImage({
          imageUrl,
          albumName: albumInfo.album.name,
          fallbackColor: '#808080'
        });

        // Add the processed result to the queue
        queueItems.push({
          color: result.color,
          albumArt: result.imageUrl
        });
      } catch (error) {
        log.error('Failed to process album', { albumName: albumInfo.album.name, error });
        // Skip albums that fail to process
        log.warn('Skipping album due to processing error', { albumName: albumInfo.album.name });
      }
    }
    
    log.debug('Generated queue items', { count: queueItems.length });
    setColorQueue(queueItems);
    setIsLoading(false);
    
    // Set the first item as active when loading completes
    if (queueItems.length > 0) {
      setActiveItem(queueItems[0]);
    }
  }, []);

  const handleAlbumData = useCallback((albums: AlbumData[]) => {
    // Only process if we have albums and they have Discogs data
    if (albums.length > 0) {
      // Check if we have albums with Discogs data (masterThumbnail)
      const albumsWithDiscogsData = albums.filter(album => album.masterThumbnail);
      
      if (albumsWithDiscogsData.length > 0) {
        // Create a unique key for this set of albums
        const albumKey = albumsWithDiscogsData.map(a => `${a.album.artist}-${a.album.name}`).join('|');
        
        // Only process if we haven't processed this exact set of albums before
        if (!processedAlbums.has(albumKey)) {
          log.info('New album data with Discogs info received', { count: albumsWithDiscogsData.length });
          setIsLoading(true); // Set loading to true when we start processing
          setProcessedAlbums(prev => new Set([...prev, albumKey]));
          processAlbums(albumsWithDiscogsData);
        }
      } else {
        log.debug('Albums received but no Discogs data yet', { count: albums.length });
      }
    }
  }, [processAlbums, processedAlbums]);

  return {
    colorQueue,
    activeItem,
    setActiveItem,
    isLoading,
    handleAlbumData
  };
}
