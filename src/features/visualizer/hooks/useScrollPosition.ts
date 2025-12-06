import { useState, useEffect, useCallback, useRef } from 'react';

export interface UseScrollPositionOptions {
	itemCount: number;
	onPositionChange?: (index: number) => void;
}

/**
 * useScrollPosition - Tracks the current scroll position and maps it to an item index
 * 
 * This hook calculates which "snap point" the user is currently viewing based on
 * the scroll position. Each item corresponds to 100vh of scroll distance.
 * 
 * @param options - Configuration options
 * @param options.itemCount - Total number of items/positions
 * @param options.onPositionChange - Optional callback when position changes
 * @returns The current active index (0-based)
 */
export function useScrollPosition({ itemCount, onPositionChange }: UseScrollPositionOptions): number {
	const [activeIndex, setActiveIndex] = useState(0);
	const lastIndexRef = useRef(0);

	// Handle scroll to determine which position should be active
	const handleScroll = useCallback(() => {
		if (itemCount === 0) return;

		const scrollTop = window.scrollY;
		const windowHeight = window.innerHeight;
		
		// Calculate which position should be active based on scroll position
		// Use a threshold of 20% to trigger transition early during scroll movement
		const progress = scrollTop / windowHeight;
		const index = Math.round(progress - 0.20); // Triggers at 20% into next section
		const clampedIndex = Math.min(Math.max(index, 0), itemCount - 1);
		
		// Use ref to avoid stale closure and infinite loop issues
		if (clampedIndex !== lastIndexRef.current) {
			console.log('📍 Scroll position changed:', lastIndexRef.current, '→', clampedIndex, `(${Math.round(progress * 100)}% through section)`);
			lastIndexRef.current = clampedIndex;
			setActiveIndex(clampedIndex);
			onPositionChange?.(clampedIndex);
		}
	}, [itemCount, onPositionChange]);

	// Add scroll listener with both scroll and scrollend events for better snap detection
	useEffect(() => {
		window.addEventListener('scroll', handleScroll, { passive: true });
		window.addEventListener('scrollend', handleScroll, { passive: true });
		
		// Initial call to set correct position
		handleScroll();
		
		return () => {
			window.removeEventListener('scroll', handleScroll);
			window.removeEventListener('scrollend', handleScroll);
		};
	}, [handleScroll]);

	return activeIndex;
}

