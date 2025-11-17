import { normalizeHexColor } from "@/lib/color";

export type QueueItem = {
	color: string;
	albumArt?: string;
};

// Function to sort colors by color wheel order: white/light gray → red → orange → yellow → green → blue → purple → dark gray/black
export function sortColorsInGradientOrder(items: QueueItem[]): QueueItem[] {
	if (items.length <= 1) return items;
	
	// Convert hex colors to HSL for sorting
	const itemsWithValues = items.map((item, index) => {
		const hex = item.color.replace('#', '');

		// Convert hex to RGB
		const r = parseInt(hex.substr(0, 2), 16) / 255;
		const g = parseInt(hex.substr(2, 2), 16) / 255;
		const b = parseInt(hex.substr(4, 2), 16) / 255;
		
		// Calculate perceived luminance
		const luminance = 0.299 * r + 0.587 * g + 0.114 * b;
		
		// Calculate color neutrality (how close to pure gray)
		const neutrality = Math.sqrt(
			Math.pow(r - luminance, 2) + 
			Math.pow(g - luminance, 2) + 
			Math.pow(b - luminance, 2)
		);
		
		// Calculate hue for color wheel ordering
		const max = Math.max(r, g, b);
		const min = Math.min(r, g, b);
		let h = 0;
		
		if (max !== min) {
			const d = max - min;
			switch (max) {
				case r: h = (g - b) / d + (g < b ? 6 : 0); break;
				case g: h = (b - r) / d + 2; break;
				case b: h = (r - g) / d + 4; break;
			}
			h /= 6;
		}
		
		const hueDegrees = h * 360;
		
		// Determine color category and wheel order
		let colorWheelOrder = 0;
		
		// Check if it's white/light gray (very light and neutral)
		if (luminance > 0.8 && neutrality < 0.1) {
			colorWheelOrder = -2; // Put at very top
		}
		// Check if it's black/dark gray (very dark and neutral)
		else if (luminance < 0.15 && neutrality < 0.05) {
			// Much stricter thresholds - only truly black colors
			colorWheelOrder = 999; // Put at very bottom
		}
		// Check if it's light gray (light but not white)
		else if (luminance > 0.6 && neutrality < 0.2) {
			colorWheelOrder = -1; // Put after white
		}
		// Check if it's dark gray (dark but not black)
		else if (luminance < 0.3 && neutrality < 0.05) {
			// Much stricter neutrality threshold - only truly neutral colors
			// This prevents dark colored colors from being misclassified
			colorWheelOrder = 998; // Put before black
		}
		// Otherwise it's a colored color - use color wheel order
		else {
			if ((hueDegrees >= 350 || hueDegrees <= 10) && luminance < 0.8) {
				// Red range - only if not too light
				// Use hue as a sub-sort to group similar reds together
				colorWheelOrder = 0 + (hueDegrees / 360);
			} else if (hueDegrees >= 10 && hueDegrees <= 45 && luminance < 0.8) {
				// Orange range - expanded to include intermediate hues
				// Use hue as a sub-sort to group similar oranges together
				colorWheelOrder = 1 + (hueDegrees / 360);
			} else if (hueDegrees >= 50 && hueDegrees <= 70) {
				// Yellow range
				colorWheelOrder = 2 + (hueDegrees / 360);
			} else if (hueDegrees >= 70 && hueDegrees <= 150) {
				// Green range
				colorWheelOrder = 3 + (hueDegrees / 360);
			} else if (hueDegrees >= 150 && hueDegrees <= 250) {
				// Blue range
				colorWheelOrder = 4 + (hueDegrees / 360);
			} else if (hueDegrees >= 250 && hueDegrees <= 350) {
				// Purple range
				colorWheelOrder = 5 + (hueDegrees / 360);
			} else {
				// Any other colors - use their natural rainbow order
				colorWheelOrder = 6 + (hueDegrees / 360);
			}
		}
		
		return { ...item, luminance, neutrality, hueDegrees, colorWheelOrder, originalIndex: index };
	});
	
	// Sort by color wheel order (which includes white/black categories)
	const sorted = itemsWithValues.sort((a, b) => {
		// Primary: sort by color wheel order
		if (a.colorWheelOrder !== b.colorWheelOrder) {
			return a.colorWheelOrder - b.colorWheelOrder;
		}
		
		// Secondary: if color wheel order is same, sort by original position to keep duplicates together
		// This ensures stable sorting and groups identical colors together
		return a.originalIndex - b.originalIndex;
	});
	
	return sorted.map(item => ({
		color: item.color,
		albumArt: item.albumArt
	}));
}

// Function to normalize and sort a color queue
export function processColorQueue(queue: QueueItem[]): QueueItem[] {
	if (queue.length === 0) return [];
	
	// Normalize hex colors and sort in color wheel order
	const normalizedQueue = queue.map(q => ({ ...q, color: normalizeHexColor(q.color) }));
	return sortColorsInGradientOrder(normalizedQueue);
}

// Function to get the display bars for the color queue
export function getDisplayBars(items: QueueItem[]): QueueItem[] {
	// If there are no items, return an empty array
	if (items.length === 0) return [];
	const out: QueueItem[] = [];

	// Get items 1-10 from the queue for sunset reflection effect
	// Skip the first item (index 0) as it is the active color sent to Vinyl.tsx
	// Items 1-10 are displayed as horizontal bars in the sunset reflection
	for (let i = 1; i < Math.min(11, items.length); i++) {
		if (items[i]) { // Ensure the item exists before adding it
			out.push(items[i]);
		}
	}
	return out;
}

