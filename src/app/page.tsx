"use client";

import Link from "next/link";
import Vinyl from "@/components/Vinyl";
import { buildOklchGradient } from "@/lib/color";
import ColorQueue, { QueueItem } from "@/components/ColorQueue";
import { useMemo, useState } from "react";

export default function Home() {
  const initialQueue: QueueItem[] = useMemo(
    () => [
      { color: "#ff8a00" }, // vinyl starts here
      { color: "#fb923c" }, // orange
      { color: "#facc15" }, // yellow
      { color: "#22c55e" }, // green
      { color: "#60a5fa" }, // blue
      { color: "#6366f1" }, // indigo
    ],
    []
  );

  const [active, setActive] = useState<QueueItem>(initialQueue[0]);

  return (
    <main
      className="min-h-screen size-full flex flex-col relative overflow-hidden"
      style={{ background: buildOklchGradient(active.color), transition: "background 600ms ease" }}
    >
      {/* Header with title and tagline */}
      <div className="pointer-events-none absolute top-12 left-1/2 -translate-x-1/2 z-20 text-center px-6">
        <h1 className="text-6xl font-sarina text-white mb-4">
          wvlength
        </h1>
        <p className="text-2xl font-sarina text-white">
          Find your frequency.
        </p>
      </div>

      {/* Vinyl Record Sun */}
      <div className="absolute bottom-1/2 left-1/2 transform -translate-x-1/2 z-10">
        <div className="relative w-96 h-48">
          <Vinyl size={384} color={active.color} albumArt={active.albumArt} />
        </div>
      </div>

      {/* Sky area above vinyl */}
      <div className="flex-1 min-h-[33vh]"></div>

      {/* Horizontal queue (bars) */}
      <ColorQueue
        className="relative z-20 flex-1 flex flex-col w-full"
        queue={initialQueue}
        intervalMs={10000}
        onChangeTop={setActive}
      />

      {/* Quick links (non-blocking) */}
      <div className="absolute bottom-6 left-1/2 -translate-x-1/2 z-20 flex gap-3">
        <Link
          href="https://nextjs.org/docs"
          className="rounded-md px-4 py-2 text-sm font-medium bg-slate-900 text-white/95"
          target="_blank"
          rel="noopener noreferrer"
        >
          Next.js Docs
        </Link>
        <Link
          href="https://tailwindcss.com/docs"
          className="rounded-md px-4 py-2 text-sm font-medium border border-slate-900/20 bg-white/50 backdrop-blur"
          target="_blank"
          rel="noopener noreferrer"
        >
          Tailwind Docs
        </Link>
      </div>
    </main>
  );
}
