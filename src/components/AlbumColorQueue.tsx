"use client";

import { useEffect, useState } from "react";
import ColorQueue, { QueueItem } from "./ColorQueue";

// Function to extract dominant color from an image
function extractDominantColor(imageElement: HTMLImageElement): string {
	const canvas = document.createElement('canvas');
	const ctx = canvas.getContext('2d');
	if (!ctx) return '#000000';
	
	canvas.width = imageElement.naturalWidth;
	canvas.height = imageElement.naturalHeight;
	
	ctx.drawImage(imageElement, 0, 0);
	
	const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
	const data = imageData.data;
	
	// Sample pixels and find the most common color
	const colorCounts: { [key: string]: number } = {};
	const sampleStep = Math.max(1, Math.floor(data.length / 4 / 1000)); // Sample every 1000th pixel
	
	for (let i = 0; i < data.length; i += sampleStep * 4) {
		const r = data[i];
		const g = data[i + 1];
		const b = data[i + 2];
		
		// Quantize colors to reduce noise
		const quantizedR = Math.floor(r / 32) * 32;
		const quantizedG = Math.floor(g / 32) * 32;
		const quantizedB = Math.floor(b / 32) * 32;
		
		const colorKey = `#${quantizedR.toString(16).padStart(2, '0')}${quantizedG.toString(16).padStart(2, '0')}${quantizedB.toString(16).padStart(2, '0')}`;
		colorCounts[colorKey] = (colorCounts[colorKey] || 0) + 1;
	}
	
	// Find the most common color
	let dominantColor = '#000000';
	let maxCount = 0;
	
	for (const [color, count] of Object.entries(colorCounts)) {
		if (count > maxCount) {
			maxCount = count;
			dominantColor = color;
		}
	}
	
	return dominantColor;
}

export default function AlbumColorQueue() {
	const [colorQueue, setColorQueue] = useState<QueueItem[]>([]);
	const [isLoading, setIsLoading] = useState(true);
	
	useEffect(() => {
		const albumCovers = [
			'/images/albumcover1.png',
			'/images/albumcover2.png',
			'/images/albumcover3.png',
			'/images/albumcover4.png',
			'/images/albumcover5.png',
			'/images/albumcover6.png'
		];
		
		const loadImages = async () => {
			const queueItems: QueueItem[] = [];
			
			for (const coverPath of albumCovers) {
				try {
					const img = new Image();
					img.crossOrigin = 'anonymous';
					
					await new Promise<void>((resolve, reject) => {
						img.onload = () => {
							const dominantColor = extractDominantColor(img);
							queueItems.push({
								color: dominantColor,
								albumArt: coverPath
							});
							resolve();
						};
						img.onerror = reject;
						img.src = coverPath;
					});
				} catch (error) {
					console.error(`Failed to load image: ${coverPath}`, error);
					// Fallback to a default color if image fails to load
					queueItems.push({
						color: '#808080',
						albumArt: coverPath
					});
				}
			}
			
			setColorQueue(queueItems);
			setIsLoading(false);
		};
		
		loadImages();
	}, []);
	
	if (isLoading) {
		return (
			<div className="flex-1 flex items-center justify-center">
				<div className="text-center">
					<div className="animate-spin rounded-full h-8 w-8 border-b-2 border-gray-900 mx-auto mb-2"></div>
					<p className="text-sm text-gray-600">Loading album colors...</p>
				</div>
			</div>
		);
	}
	
	return (
		<ColorQueue 
			queue={colorQueue}
			intervalMs={8000}
			fadeMs={800}
			className="flex-1 flex flex-col w-full relative"
		/>
	);
} 