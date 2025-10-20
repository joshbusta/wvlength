"use client";

import Vinyl from "@/components/Vinyl";
import ColorQueue from "@/components/ColorQueue";
import { QueueItem } from "@/components/SortColors";
import AlbumColorQueue from "@/components/AlbumColorQueue";
import AnimatedLogo from "@/components/AnimatedLogo";
import { useState } from "react";

export default function Home() {
  const [active, setActive] = useState<QueueItem | null>(null);
  const [albumQueue, setAlbumQueue] = useState<QueueItem[]>([]);

  return (
    <main className="relative">
      <AlbumColorQueue 
        onChangeTop={setActive} 
        onQueueGenerated={setAlbumQueue}
      />

      {/* Scroll-based gradient background */}
      {albumQueue.length > 0 && (
        <ColorQueue
          queue={albumQueue}
          onChangeTop={setActive}
        />
      )}

      {/* Fixed vinyl component that stays visible while scrolling */}
      <div className="fixed inset-0 pointer-events-none flex items-center justify-center z-10" style={{ top: '-15vh' }}>
        <div className="relative w-96 h-48">
          <Vinyl size={384} color={active?.color || "#808080"} albumArt={active?.albumArt} />
        </div>
      </div>

      {/* Fixed header with animated logo and tagline */}
      <div className="pointer-events-none fixed top-12 left-1/2 -translate-x-1/2 z-20 text-center px-6">
        <AnimatedLogo />
        <p className="text-2xl font-arlon font-extrabold text-white -mt-2">
          Find your frequency.
        </p>
      </div>

      {/* Content container with proper height for scrolling */}
      <div className="relative w-full" style={{ height: `${(albumQueue.length + 1) * 100}vh` }}>
      </div>
    </main>
  );
}
