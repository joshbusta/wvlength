"use client";

import Vinyl from "@/features/visualizer/components/Vinyl";
import ColorQueue from "@/features/visualizer/components/ColorQueue";
import ScrollProgress from "@/features/visualizer/components/ScrollProgress";
import ScrollSnapPoints from "@/features/visualizer/components/ScrollSnapPoints";
import AnimatedLogo from "@/shared/components/AnimatedLogo";
import { ErrorPage, getErrorMessage } from "@/shared/components/ErrorMessage";
import { LoadingSkeleton } from "@/shared/components/LoadingSkeleton";
import { ProcessingIndicator } from "@/shared/components/ProcessingIndicator";
import { useAlbums } from "@/features/albums/hooks/useAlbums";
import { useAlbumColors } from "@/features/albums/hooks/useAlbumColors";

export default function Home() {
  // Load albums (cache-first, then Billboard)
  const { albums, isLoading: isLoadingAlbums, error } = useAlbums();
  
  // Process colors from albums (already sorted by color wheel order)
  const { queue, isProcessing, activeItem, setActiveItem } = useAlbumColors(albums);
  
  // Calculate active index for scroll progress indicator by matching color and albumArt
  const activeIndex = activeItem 
    ? queue.findIndex(item => item.color === activeItem.color && item.albumArt === activeItem.albumArt) 
    : 0;
  
  // Show skeleton loader while albums are loading
  if (isLoadingAlbums) {
    return <LoadingSkeleton />;
  }
  
  // Show error state if loading failed
  if (error) {
    const errorDetails = getErrorMessage(error);
    return (
      <ErrorPage
        {...errorDetails}
        onRetry={() => window.location.reload()}
      />
    );
  }

  return (
    <main className="relative">
      {/* Show processing indicator while colors are being extracted */}
      {isProcessing && <ProcessingIndicator />}
      
      {/* Scroll-based gradient background */}
      {queue.length > 0 && (
        <ColorQueue
          queue={queue}
          onChangeTop={setActiveItem}
        />
      )}

      {/* Fixed vinyl component that stays visible while scrolling */}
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
      <div className="pointer-events-none fixed top-12 left-1/2 -translate-x-1/2 z-20 text-center px-6">
        <AnimatedLogo />
        <p className="text-2xl font-arlon font-extrabold text-white -mt-2">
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
