import { useState, useEffect } from 'react';
import { QueueItem, processColorQueue } from '@/shared/lib/color/sorting';
import { processAlbumImage } from '../services/colorExtraction';
import { AlbumData } from '../types';
import { logger } from '@/shared/utils/logger';

const log = logger.context('useAlbumColors');

export interface UseAlbumColorsResult {
  queue: QueueItem[];
  isProcessing: boolean;
  activeItem: QueueItem | null;
  setActiveItem: (item: QueueItem | null) => void;
}

/**
 * Processes albums to extract dominant colors for visualization.
 * 
 * @param albums - Array of album data to process
 * @returns Object with color queue, processing state, and active item
 */
export function useAlbumColors(albums: AlbumData[]): UseAlbumColorsResult {
  const [queue, setQueue] = useState<QueueItem[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [activeItem, setActiveItem] = useState<QueueItem | null>(null);
  
  useEffect(() => {
    async function processColors() {
      if (albums.length === 0) {
        setQueue((q) => (q.length === 0 ? q : []));
        setActiveItem((a) => (a === null ? a : null));
        return;
      }
      
      setIsProcessing(true);
      
      try {
        // Process all albums in parallel for 3-5x performance improvement
        const processPromises = albums.map(async (albumData): Promise<QueueItem | null> => {
          // Use the full-size artwork if available, otherwise fallback to thumbnail
          const imageUrl = albumData.fullSizeArtwork || albumData.masterThumbnail;
          
          // Skip albums without artwork
          if (!imageUrl) {
            log.warn('Album has no artwork, skipping', { albumName: albumData.album.name });
            return null;
          }
          
          const result = await processAlbumImage({
            imageUrl,
            albumName: albumData.album.name,
            fallbackColor: '#808080'
          });
          
          return {
            color: result.color,
            albumArt: result.imageUrl
          } as QueueItem;
        });
        
        const queueItems = (await Promise.all(processPromises)).filter((item): item is QueueItem => item !== null);
        
        // Sort by color wheel order for smooth gradient transitions
        const sortedQueue = processColorQueue(queueItems);
        
        log.info('Generated color queue (parallel processing)', { count: sortedQueue.length });
        setQueue(sortedQueue);
        
        // Set the first item as active when loading completes
        if (sortedQueue.length > 0) {
          setActiveItem(sortedQueue[0]);
        }
      } catch (error) {
        log.error('Failed to process album colors', error);
        // Set empty queue on error
        setQueue([]);
        setActiveItem(null);
      } finally {
        setIsProcessing(false);
      }
    }
    
    processColors();
  }, [albums]);
  
  return {
    queue,
    isProcessing,
    activeItem,
    setActiveItem
  };
}

