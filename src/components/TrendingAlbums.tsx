'use client';

import React, { useEffect, useMemo } from 'react';
import { AlbumData } from '../types/album';
import { useBillboardAlbums } from '../hooks/useBillboardAlbums';
import { useDiscogsData, AlbumDataCollector } from '../hooks/useDiscogsData';
import { useDiscogsCache } from './DiscogsCacheProvider';

interface TrendingAlbumsProps {
  children?: (albums: AlbumData[]) => React.ReactNode;
  onData?: (albums: AlbumData[]) => void;
}

// Fetches top 10 Billboard albums, enriches with Discogs data, and provides via render prop
const TrendingAlbums = ({ children, onData }: TrendingAlbumsProps) => {
  const { albums, loading: billboardLoading } = useBillboardAlbums(10);
  const { albumData, loading: discogsLoading, isComplete, handleAlbumData } = useDiscogsData(albums);
  const { getCachedPath } = useDiscogsCache();

  // Resolve cached image paths for the album data
  const resolvedAlbumData = useMemo(() => {
    return albumData.map(data => {
      if (!data.masterId) return data;

      const resolvedData = { ...data };
      
      // Try to resolve full-size artwork from cache first
      const cachedMaster = getCachedPath(data.masterId, 'master');
      if (cachedMaster) {
        resolvedData.fullSizeArtwork = cachedMaster;
      }
      
      // Try to resolve thumbnail from cache first
      const cachedThumb = getCachedPath(data.masterId, 'thumb');
      if (cachedThumb) {
        resolvedData.masterThumbnail = cachedThumb;
      }
      
      return resolvedData;
    });
  }, [albumData, getCachedPath]);

  // Call onData callback when data is complete
  useEffect(() => {
    if (isComplete && onData) {
      onData(resolvedAlbumData);
    }
  }, [isComplete, resolvedAlbumData, onData]);

  // Show loading state
  if (billboardLoading || discogsLoading) {
    console.log('TrendingAlbums loading state:', { billboardLoading, discogsLoading, albumsCount: albums.length, albumDataCount: albumData.length });
    return <p>Loading trending albums...</p>;
  }

  return (
    <>
      {albums.map((album, index) => (
        <AlbumDataCollector
          key={`${album.name}-${album.artist}-${index}`}
          album={album}
          onCollect={handleAlbumData}
        />
      ))}
      {children ? children(resolvedAlbumData) : null}
    </>
  );
};

export default TrendingAlbums;
