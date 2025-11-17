"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import { QueueItem, processColorQueue } from "@/shared/lib/color/sorting";
import { buildScrollableGradient } from "@/shared/lib/color";

export type ColorQueueProps = {
	queue: QueueItem[];
	onChangeTop?: (item: QueueItem) => void;
	className?: string;
};

// Main ColorQueue component - creates a scroll-based gradient
export default function ColorQueue({ queue, onChangeTop, className }: ColorQueueProps) {
	const [items, setItems] = useState<QueueItem[]>([]);
	const [activeColorIndex, setActiveColorIndex] = useState(0);
	const containerRef = useRef<HTMLDivElement>(null);

	// Update items when queue prop changes
	useEffect(() => {
		if (queue.length > 0) {
			const sortedQueue = processColorQueue(queue);
			setItems(sortedQueue);
			setActiveColorIndex(0);
		}
	}, [queue]);

	// Update the top item when the active color changes
	useEffect(() => {
		if (items.length > 0 && onChangeTop) {
			const activeColor = items[activeColorIndex];
			if (activeColor) {
				onChangeTop(activeColor);
			}
		}
	}, [items, onChangeTop, activeColorIndex]);

	// Handle scroll to determine which color should be active
	const handleScroll = useCallback(() => {
		if (!containerRef.current || items.length === 0) return;

		const scrollTop = window.scrollY;
		const windowHeight = window.innerHeight;
		
		// Calculate which color should be active based on scroll position
		// With smooth gradients, each color's "center" is at the middle of its viewport height
		// Add a small offset to account for the blending transition
		const adjustedScrollTop = scrollTop + (windowHeight * 0.5); // Center of current viewport
		const colorIndex = Math.floor(adjustedScrollTop / windowHeight);
		const clampedIndex = Math.min(Math.max(colorIndex, 0), items.length - 1);
		
		if (clampedIndex !== activeColorIndex) {
			setActiveColorIndex(clampedIndex);
		}
	}, [items, activeColorIndex]);

	// Add scroll listener
	useEffect(() => {
		window.addEventListener('scroll', handleScroll, { passive: true });
		return () => {
			window.removeEventListener('scroll', handleScroll);
		};
	}, [handleScroll]);

	// Don't render anything if no items
	if (items.length === 0) return null;

	// Extract just the colors for the gradient
	const colors = items.map(item => item.color);

	return (
		<div 
			ref={containerRef}
			className={`absolute top-0 left-0 w-full -z-10 ${className || ''}`}
			style={{
				background: buildScrollableGradient(colors),
				height: `${(items.length + 1) * 100}vh`, // Add extra height for smooth blending transitions
				minHeight: '100vh', // Ensure minimum height
			}}
		/>
	);
}

