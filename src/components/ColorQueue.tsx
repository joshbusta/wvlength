"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { buildOklchHorizontalSpan, normalizeHexColor } from "@/lib/color";

export type QueueItem = {
	color: string;
	albumArt?: string;
};

export type ColorQueueProps = {
	queue: QueueItem[];
	intervalMs?: number;
	fadeMs?: number;
	onChangeTop?: (item: QueueItem) => void;
	className?: string;
};

function getDisplayBars(items: QueueItem[]): QueueItem[] {
	if (items.length === 0) return [];
	const out: QueueItem[] = [];
	for (let i = 1; i <= 5; i++) {
		out.push(items[i % items.length]);
	}
	return out;
}

function sortColorsInGradientOrder(items: QueueItem[]): QueueItem[] {
	if (items.length <= 1) return items;
	
	// Convert hex colors to HSL for better gradient sorting
	const itemsWithHSL = items.map(item => {
		const hex = item.color.replace('#', '');
		const r = parseInt(hex.substr(0, 2), 16) / 255;
		const g = parseInt(hex.substr(2, 2), 16) / 255;
		const b = parseInt(hex.substr(4, 2), 16) / 255;
		
		const max = Math.max(r, g, b);
		const min = Math.min(r, g, b);
		let h = 0, s = 0;
		const l = (max + min) / 2;
		
		if (max !== min) {
			const d = max - min;
			s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
			switch (max) {
				case r: h = (g - b) / d + (g < b ? 6 : 0); break;
				case g: h = (b - r) / d + 2; break;
				case b: h = (r - g) / d + 4; break;
			}
			h /= 6;
		}
		
		return { ...item, h, s, l };
	});
	
	// Sort by hue, then by lightness, then by saturation
	return itemsWithHSL
		.sort((a, b) => {
			// Primary sort by hue
			if (Math.abs(a.h - b.h) > 0.1) {
				return a.h - b.h;
			}
			// Secondary sort by lightness
			if (Math.abs(a.l - b.l) > 0.05) {
				return a.l - b.l;
			}
			// Tertiary sort by saturation
			return a.s - b.s;
		})
		.map(item => ({
			color: item.color,
			albumArt: item.albumArt
		}));
}

export default function ColorQueue({ queue, intervalMs = 10000, fadeMs = 600, onChangeTop, className }: ColorQueueProps) {
	const [items, setItems] = useState<QueueItem[]>(() => {
		const normalizedQueue = queue.map(q => ({ ...q, color: normalizeHexColor(q.color) }));
		return sortColorsInGradientOrder(normalizedQueue);
	});
	const [overlayItems, setOverlayItems] = useState<QueueItem[] | null>(null);
	const [isCrossfading, setIsCrossfading] = useState(false);
	const timerRef = useRef<NodeJS.Timeout | null>(null);

	const currentBars = useMemo(() => getDisplayBars(items), [items]);
	const nextBars = useMemo(() => (overlayItems ? getDisplayBars(overlayItems) : []), [overlayItems]);

	useEffect(() => {
		if (items.length > 0 && onChangeTop) onChangeTop(items[0]);
	}, []); // eslint-disable-line react-hooks/exhaustive-deps

	useEffect(() => {
		if (timerRef.current) clearInterval(timerRef.current);
		timerRef.current = setInterval(() => {
			// Prepare next rotation
			setItems(prev => {
				if (prev.length === 0) return prev;
				const [first, ...rest] = prev;
				const rotated = [...rest, first];
				// Start crossfade: overlay the next bars and notify parent immediately
				setOverlayItems(rotated);
				setIsCrossfading(true);
				if (onChangeTop) onChangeTop(rotated[0]);
				// After fade, commit rotation and clear overlay
				setTimeout(() => {
					setIsCrossfading(false);
					setOverlayItems(null);
					setItems(rotated);
				}, fadeMs);
				return prev; // keep current during crossfade; commit after timeout
			});
		}, intervalMs);
		return () => {
			if (timerRef.current) clearInterval(timerRef.current);
		};
	}, [intervalMs, fadeMs, onChangeTop]);

	return (
		<div className={className ?? "flex-1 flex flex-col w-full relative"}>
			{/* Base (current) bars */}
			<div className="flex-1 flex flex-col w-full">
				{currentBars.map((it, idx) => (
					<div
						key={`curr-${it.color}-${idx}`}
						className="flex-1 w-full"
						style={{ background: buildOklchHorizontalSpan(it.color, { toward: idx % 2 === 0 ? "dark" : "light" }) }}
					/>
				))}
			</div>

			{/* Overlay (next) bars that fade in */}
			<div
				className="absolute inset-0 flex flex-col w-full pointer-events-none"
				style={{
					opacity: isCrossfading ? 1 : 0,
					transition: `opacity ${fadeMs}ms ease`,
				}}
			>
				{nextBars.map((it, idx) => (
					<div
						key={`next-${it.color}-${idx}`}
						className="flex-1 w-full"
						style={{ background: buildOklchHorizontalSpan(it.color, { toward: idx % 2 === 0 ? "dark" : "light" }) }}
					/>
				))}
			</div>
		</div>
	);
} 