"use client";

import Image from "next/image";
import { CSSProperties, useEffect, useState } from "react";
import { buildOklchGradient, buildOklchGrooveGradient, deriveColorVariants } from "@/shared/lib/color";

export type VinylProps = {
  color?: string; // base color for the vinyl gradient
  albumArt?: string;
  size?: number;
  className?: string;
  spinning?: boolean; // defaults to true
  /**
   * Defaults to true: grey placeholder until mounted, then a shrink/fade
   * whenever color or art changes. False renders props directly with no
   * placeholder or fade (used where many vinyls change at once, e.g. search).
   */
  animateChanges?: boolean;
};

export default function Vinyl({ color, albumArt, size, className, spinning = true, animateChanges = true }: VinylProps) {
  const [isVisible, setIsVisible] = useState(false);
  const [mounted, setMounted] = useState(false);

  // Buffer the display values so we can fade out old vinyl before switching to new
  const [bufferedColor, setDisplayColor] = useState(color);
  const [bufferedAlbumArt, setDisplayAlbumArt] = useState(albumArt);
  const displayColor = animateChanges ? bufferedColor : color;
  const displayAlbumArt = animateChanges ? bufferedAlbumArt : albumArt;

  // Ensure consistent color generation between server and client
  const { darkCss } = deriveColorVariants(displayColor);

  useEffect(() => {
    setMounted(true);
  }, []);

  // Trigger fade transition when color or albumArt changes
  useEffect(() => {
    if (!mounted || !animateChanges) return;

    // Fade out current vinyl
    setIsVisible(false);
    
    // Switch to new vinyl during the fade, then fade in
    const timer = setTimeout(() => {
      setDisplayColor(color);
      setDisplayAlbumArt(albumArt);
      setIsVisible(true);
    }, 100);
    
    return () => clearTimeout(timer);
  }, [color, albumArt, mounted, animateChanges]);

  // Fixed mode: inline px width/height
  // Fluid mode: no inline size, so classees below take over
  const containerStyle: CSSProperties | undefined =
  size !== undefined ? { width: size, height: size } : undefined;

  const sizeClass = size !== undefined ? "" : "w-full aspect-square";
  const spinStyle: CSSProperties = { animationDuration: "8s" };

  // Fixed mode: 55% of known disc in px
  // Fluid mode: 55% of 384px, 55% viewport on phones.

  const labelSizes =
  size !== undefined
  ? `${Math.round(size * 0.55)}px`
  : "(min-width: 768px) 212px, 55vw";

  // Prevent hydration mismatch by not rendering until mounted
  if (!mounted && animateChanges) {
    return (
      <div 
        className={`relative ${sizeClass} ${className ?? ""}`} 
        style={containerStyle}
      >
        <div className="absolute inset-0 rounded-full bg-gray-200 animate-pulse"></div>
      </div>
    );
  }

  return (
    <div 
      className={`relative ${sizeClass} transition-all duration-200 ease-in-out ${
        isVisible || !animateChanges ? 'opacity-100' : 'opacity-20 scale-75'
      } ${className ?? ""}`} 
      style={containerStyle}
    >
      <div className={`absolute inset-0 rounded-full ${spinning ? "animate-spin" : ""}`} style={spinStyle}>
        {/* Disc base gradient */}
        <div
          className="absolute inset-0 rounded-full"
          style={{ background: buildOklchGradient(displayColor) }}
        ></div>

        {/* Grooves overlay with subtle alpha */}
        <div
          className="absolute inset-0 rounded-full opacity-60"
          style={{ background: buildOklchGrooveGradient(displayColor) }}
        ></div>

        {/* Vinyl grooves (thicker guide rings) */}
        <div className="absolute inset-[3.125%] rounded-full border-2 border-black/15"></div>
        <div className="absolute inset-[9.375%] rounded-full border-2 border-black/10"></div>
        <div className="absolute inset-[15.625%] rounded-full border-2 border-black/10"></div>
        <div className="absolute inset-[21.875%] rounded-full border-2 border-black/15"></div>

        {/* Center label / hole */}
        <div
          className="absolute top-1/2 left-1/2 h-[55%] w-[55%] -translate-x-1/2 -translate-y-1/2 rounded-full overflow-hidden ring-2 ring-black/20"
          style={{ background: darkCss }}
        >
          {displayAlbumArt ? (
            <Image src={displayAlbumArt} alt="Album art" fill sizes={labelSizes} className="object-cover scale-110" />
          ) : null}
        </div>
      </div>
    </div>
  );
}

