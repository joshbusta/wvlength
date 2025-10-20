"use client";

import { useEffect, useState } from "react";
import { QueueItem } from "./SortColors";
import { AlbumData } from "../types/album";
import { useAlbumColorProcessing } from "../hooks/useAlbumColorProcessing";
import { useDiscogsCache } from "./DiscogsCacheProvider";
import TrendingAlbums from "./TrendingAlbums";

interface AlbumColorQueueProps {
	onChangeTop?: (item: QueueItem) => void;
	onQueueGenerated?: (queue: QueueItem[]) => void;
}

export default function AlbumColorQueue({ onChangeTop, onQueueGenerated }: AlbumColorQueueProps) {
	console.log('AlbumColorQueue component mounted');
	const [currentAlbums, setCurrentAlbums] = useState<AlbumData[]>([]);
	const { colorQueue, isLoading, handleAlbumData } = useAlbumColorProcessing();
	const { loading: cacheLoading, availableMasterIds, cachedImages } = useDiscogsCache();

	// When cache loads, check if we have local images to process
	const hasCachedImages = availableMasterIds.size > 0;

	// Load local Discogs images when cache is ready and has images
	useEffect(() => {
		if (!cacheLoading && hasCachedImages) {
			const albumsFromCache: AlbumData[] = Array.from(availableMasterIds).map((id) => {
				const masterId = Number(id);
				const imagePath = cachedImages[`master_${id}`]; // Already constructed path from provider
				return {
					album: { name: id, artist: 'Discogs Cache' },
					masterId: masterId || undefined,
					masterThumbnail: imagePath,
					fullSizeArtwork: imagePath
				};
			});
			if (albumsFromCache.length > 0) {
				console.log('Loaded', albumsFromCache.length, 'albums from cache');
				setCurrentAlbums(albumsFromCache);
			}
		}
	}, [cacheLoading, hasCachedImages, availableMasterIds, cachedImages]);
	
	// Handle album data processing when currentAlbums changes
	useEffect(() => {
		handleAlbumData(currentAlbums, onChangeTop, onQueueGenerated);
	}, [currentAlbums, handleAlbumData, onChangeTop, onQueueGenerated]);
	
	// If we have cached images, we're processing them and don't need TrendingAlbums
	if (hasCachedImages) {
		console.log('Using cached images; loaded', availableMasterIds.size, 'local images for processing.');
		return null;
	}
	
	// Use TrendingAlbums when cache is empty or still loading
	console.log('No cached images available, using TrendingAlbums');
	return (
		<TrendingAlbums
			onData={(albums) => {
				console.log('TrendingAlbums provided', albums.length, 'albums');
				if (albums.length > 0) {
					setCurrentAlbums(albums);
				}
			}}
		>
			{/* Optional loading UI handled inside queue */}
		</TrendingAlbums>
	);
} 