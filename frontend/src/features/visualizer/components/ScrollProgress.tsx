"use client";

export type ScrollProgressProps = {
	totalItems: number;
	activeIndex: number;
	className?: string;
};

export default function ScrollProgress({ totalItems, activeIndex, className }: ScrollProgressProps) {
	if (totalItems === 0) return null;

	return (
		<div 
			className={`fixed right-8 top-1/2 -translate-y-1/2 z-30 flex flex-col gap-3 ${className || ''}`}
			aria-label="Scroll progress indicator"
		>
			{Array.from({ length: totalItems }, (_, index) => {
				const isActive = index === activeIndex;
				return (
					<div
						key={index}
						className={`w-2 h-2 rounded-full border border-white transition-all duration-300 ${
							isActive ? 'bg-white scale-125' : 'bg-transparent'
						}`}
						aria-label={`Position ${index + 1} of ${totalItems}${isActive ? ' (current)' : ''}`}
					/>
				);
			})}
		</div>
	);
}

