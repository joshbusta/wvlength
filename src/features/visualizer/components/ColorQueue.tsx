"use client";

import { QueueItem } from "@/shared/lib/color/sorting";
import { buildScrollableGradient } from "@/shared/lib/color";
import { useScrollPosition } from "../hooks/useScrollPosition";

export type ColorQueueProps = {
	queue: QueueItem[];
	onChangeTop?: (item: QueueItem) => void;
	className?: string;
};

// Main ColorQueue component - creates a scroll-based gradient
export default function ColorQueue({ queue, onChangeTop, className }: ColorQueueProps) {
	// Track scroll position and trigger callback when position changes
	useScrollPosition({
		itemCount: queue.length,
		onPositionChange: (index) => {
			if (queue.length > 0 && onChangeTop) {
				const activeColor = queue[index];
				if (activeColor) {
					onChangeTop(activeColor);
				}
			}
		}
	});

	// Don't render anything if no items
	if (queue.length === 0) return null;

	// Extract just the colors for the gradient
	const colors = queue.map(item => item.color);

	return (
		<div 
			className={`absolute top-0 left-0 w-full -z-10 ${className || ''}`}
			style={{
				background: buildScrollableGradient(colors),
				height: `${queue.length * 100}vh`, // Match snap points at 100vh intervals
				minHeight: '100vh', // Ensure minimum height
			}}
		/>
	);
}

