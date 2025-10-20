import { useState, useCallback } from 'react';
import { QueueItem } from '../components/SortColors';
import { processAlbumImage } from '../lib/colorProcessing';
import { AlbumData } from '../types/album';

export function useAlbumColorProcessing() {
  const [colorQueue, setColorQueue] = useState<QueueItem[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [processedAlbums, setProcessedAlbums] = useState<Set<string>>(new Set());

  const processAlbums = useCallback(async (
    albums: AlbumData[],
    onChangeTop?: (item: QueueItem) => void,
    onQueueGenerated?: (queue: QueueItem[]) => void
  ) => {
    console.log('Processing albums:', albums.map(a => `${a.album.artist} - ${a.album.name}`));
    const queueItems: QueueItem[] = [];
    
    // Process each album to extract or generate dominant colors
    for (const albumInfo of albums) {
      try {
        console.log('AlbumInfo:', albumInfo);
        // Use the full-size artwork if available, otherwise fallback to thumbnail, then default
        const imageUrl = albumInfo.fullSizeArtwork || albumInfo.masterThumbnail || '/images/albumcover1.png';
        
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
        console.error(`Failed to process album: ${albumInfo.album.name}`, error);
        // Fallback to a default color if processing fails
        queueItems.push({
          color: '#808080',
          albumArt: '/images/albumcover1.png'
        });
      }
    }
    
    console.log('Generated queue items:', queueItems.length);
    setColorQueue(queueItems);
    setIsLoading(false);
    
    // Set the first item as active when loading completes
    if (queueItems.length > 0 && onChangeTop) {
      onChangeTop(queueItems[0]);
    }
    
    // Notify parent component that queue has been generated
    if (onQueueGenerated) {
      onQueueGenerated(queueItems);
    }
  }, []);

  const handleAlbumData = useCallback((
    albums: AlbumData[],
    onChangeTop?: (item: QueueItem) => void,
    onQueueGenerated?: (queue: QueueItem[]) => void
  ) => {
    // Only process if we have albums and they have Discogs data
    if (albums.length > 0) {
      // Check if we have albums with Discogs data (masterThumbnail)
      const albumsWithDiscogsData = albums.filter(album => album.masterThumbnail);
      
      if (albumsWithDiscogsData.length > 0) {
        // Create a unique key for this set of albums
        const albumKey = albumsWithDiscogsData.map(a => `${a.album.artist}-${a.album.name}`).join('|');
        
        // Only process if we haven't processed this exact set of albums before
        if (!processedAlbums.has(albumKey)) {
          console.log('New album data with Discogs info received:', albumsWithDiscogsData.length, 'albums');
          setIsLoading(true); // Set loading to true when we start processing
          setProcessedAlbums(prev => new Set([...prev, albumKey]));
          processAlbums(albumsWithDiscogsData, onChangeTop, onQueueGenerated);
        }
      } else {
        console.log('Albums received but no Discogs data yet:', albums.length, 'albums');
      }
    }
  }, [processAlbums, processedAlbums]);

  return {
    colorQueue,
    isLoading,
    handleAlbumData
  };
}
