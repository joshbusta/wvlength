import { useState, useEffect, useCallback } from 'react';
import { Album, AlbumData } from '../types/album';
import { useDiscogsSearch } from './useDiscogsSearch';

export interface UseDiscogsDataResult {
  albumData: AlbumData[];
  loading: boolean;
  isComplete: boolean;
  handleAlbumData: (album: Album, masterId?: number, masterThumbnail?: string, fullSizeArtwork?: string) => void;
}

/**
 * Hook to enrich albums with Discogs data (master IDs, thumbnails, full-size artwork)
 * @param albums - Array of albums to enrich with Discogs data
 * @returns Object containing enriched album data, loading state, completion status, and data handler
 */
export function useDiscogsData(albums: Album[]): UseDiscogsDataResult {
  const [albumData, setAlbumData] = useState<AlbumData[]>([]);
  const [isComplete, setIsComplete] = useState(false);
  const [hasTimedOut, setHasTimedOut] = useState(false);

  // Handle album data collection, avoiding unnecessary state updates
  const handleAlbumData = useCallback((album: Album, masterId?: number, masterThumbnail?: string, fullSizeArtwork?: string) => {
    console.log('handleAlbumData called:', { 
      album: `${album.artist} - ${album.name}`, 
      masterId, 
      hasThumbnail: !!masterThumbnail, 
      hasArtwork: !!fullSizeArtwork 
    });
    setAlbumData(prev => {
      const existingIndex = prev.findIndex(item => 
        item.album.name === album.name && item.album.artist === album.artist
      );
      
      if (existingIndex >= 0) {
        // Skip update if data hasn't changed
        const existing = prev[existingIndex];
        if (existing.masterId === masterId && existing.masterThumbnail === masterThumbnail && existing.fullSizeArtwork === fullSizeArtwork) {
          console.log('Skipping duplicate album data update');
          return prev;
        }
        const updated = [...prev];
        updated[existingIndex] = { album, masterId, masterThumbnail, fullSizeArtwork };
        console.log('Updated existing album data');
        return updated;
      } else {
        const newData = [...prev, { album, masterId, masterThumbnail, fullSizeArtwork }];
        console.log('Added new album data, total count:', newData.length);
        return newData;
      }
    });
  }, []);

  // Mark as complete when all albums are processed
  useEffect(() => {
    console.log('useDiscogsData completion check:', { 
      albumDataLength: albumData.length, 
      albumsLength: albums.length, 
      isComplete, 
      hasTimedOut 
    });
    if (albumData.length === albums.length && albums.length > 0 && !isComplete) {
      console.log('Marking Discogs data as complete');
      setIsComplete(true);
    }
  }, [albumData, albums.length, isComplete, hasTimedOut]);

  // Reset completion flag when albums change
  useEffect(() => {
    setIsComplete(false);
    setAlbumData([]);
  }, [albums]);

  // Check if any album is still loading
  // Add a timeout to prevent infinite loading
  useEffect(() => {
    if (albums.length > 0 && albumData.length < albums.length) {
      const timeout = setTimeout(() => {
        console.log('Discogs data loading timed out after 30 seconds');
        setHasTimedOut(true);
      }, 30000); // 30 second timeout
      
      return () => clearTimeout(timeout);
    } else {
      setHasTimedOut(false);
    }
  }, [albums.length, albumData.length]);
  
  const loading = albumData.length < albums.length && albums.length > 0 && !hasTimedOut;

  return {
    albumData,
    loading,
    isComplete,
    handleAlbumData
  };
}

/**
 * Component to collect album data from Discogs search results
 * This is used internally by useDiscogsData to avoid setState during render
 */
export const AlbumDataCollector = ({ 
  album, 
  onCollect 
}: { 
  album: Album;
  onCollect: (album: Album, masterId?: number, masterThumbnail?: string, fullSizeArtwork?: string) => void;
}) => {
  const { loading, results, masterData } = useDiscogsSearch(album.name, album.artist);

  useEffect(() => {
    if (!loading) {
      if (results.length > 0) {
        const masterId = results[0]?.id;
        const masterThumbnail = results[0]?.thumb || results[0]?.cover_image;
        
        // Get full-size artwork from masterData if available (raw URLs)
        // Cache resolution will be handled by useCachedImages in TrendingAlbums
        let fullSizeArtwork: string | undefined;
        if (masterData?.images && masterData.images.length > 0) {
          const primaryImage = masterData.images.find(img => img.type === 'primary') || masterData.images[0];
          fullSizeArtwork = primaryImage.uri;
        }
        
        onCollect(album, masterId, masterThumbnail, fullSizeArtwork);
      } else {
        // No results found, still call onCollect to complete the loading state
        console.log(`No Discogs results found for: ${album.artist} - ${album.name}`);
        onCollect(album, undefined, undefined, undefined);
      }
    }
  }, [album, loading, results, masterData, onCollect]);

  return null;
};
