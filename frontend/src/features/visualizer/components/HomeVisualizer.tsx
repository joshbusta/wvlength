"use client";

import { useState } from "react";
import Vinyl from "@/features/visualizer/components/Vinyl";
import ColorQueue from "@/features/visualizer/components/ColorQueue";
import ScrollProgress from "@/features/visualizer/components/ScrollProgress";
import ScrollSnapPoints from "@/features/visualizer/components/ScrollSnapPoints";
import AnimatedLogo from "@/shared/components/AnimatedLogo";
import type { QueueItem } from "@/shared/lib/color/sorting";

export default function HomeVisualizer({ queue }: { queue: QueueItem[] }) {
    const [activeItem, setActiveItem] = useState<QueueItem | null>(queue[0] ?? null);

    // Calculate active index for scroll progress indicator by matching color and albumArt
    const activeIndex = activeItem 
    ? queue.findIndex(item => item.color === activeItem.color && item.albumArt === activeItem.albumArt) 
    : 0;

    return (
        <main className="relative">
            {/* Scroll-based gradient background */}
            {queue.length > 0 && (
            <ColorQueue
                queue={queue}
                onChangeTop={setActiveItem}
            />
            )}

            {/* Fixed vinyl component */}
            <div className="fixed inset-0 pointer-events-none flex items-center z-10 pl-5.5 md:pl-0 md:justify-center -translate-y-15 md:translate-y-0" style={{ top: '-15vh' }}>
                <div className="relative w-72 h-36 md:w-96 md:h-48">
                <Vinyl 
                    size={384} 
                    color={activeItem?.color || "#808080"} 
                    albumArt={activeItem?.albumArt}
                    className="scale-75 md:scale-100"
                />
                </div>
            </div>

            {/* Fixed header with animated logo and tagline */}
            <div className="pointer-events-none fixed top-6 left-1/2 -translate-x-1/2 z-20 text-center px-6">
                <AnimatedLogo />
                <p className="text-2xl font-arlon font-extrabold text-white -mt-4">
                Find your frequency.
                </p>
            </div>

            {/* Scroll progress indicator */}
            {queue.length > 0 && (
                <ScrollProgress totalItems={queue.length} activeIndex={activeIndex} />
            )}

            {/* Snap points for scroll snapping */}
             <ScrollSnapPoints count={queue.length} />
        </main>
    );
}