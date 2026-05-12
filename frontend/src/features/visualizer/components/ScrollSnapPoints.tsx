"use client";

export type ScrollSnapPointsProps = {
	count: number;
	className?: string;
};

/**
 * ScrollSnapPoints - Renders invisible snap points for CSS scroll snapping
 * 
 * Each snap point is 100vh tall and positioned in the document flow,
 * allowing the browser's native scroll-snap to align the viewport to
 * each color position in the gradient.
 */
export default function ScrollSnapPoints({ count, className }: ScrollSnapPointsProps) {
	if (count === 0) return null;
	
	return (
		<>
			{Array.from({ length: count }, (_, index) => (
				<div
					key={`snap-${index}`}
					className={`w-full h-screen pointer-events-none snap-center snap-always ${className || ''}`}
					aria-hidden="true"
				/>
			))}
		</>
	);
}

