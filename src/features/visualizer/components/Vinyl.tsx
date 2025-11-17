import Image from "next/image";
import { CSSProperties, useEffect, useState } from "react";
import { buildOklchGradient, buildOklchGrooveGradient, deriveColorVariants } from "@/shared/lib/color";

export type VinylProps = {
  color?: string; // base color for the vinyl gradient
  albumArt?: string;
  size?: number;
  className?: string;
};

export default function Vinyl({ color, albumArt, size = 384, className }: VinylProps) {
  const [isVisible, setIsVisible] = useState(false);
  const [mounted, setMounted] = useState(false);
  
  // Ensure consistent color generation between server and client
  const { darkCss } = deriveColorVariants(color);

  useEffect(() => {
    setMounted(true);
    setIsVisible(true);
  }, []);

  const containerStyle: CSSProperties = { width: size, height: size };
  const spinStyle: CSSProperties = { animationDuration: "8s" };
  const centerSize = Math.max(36, Math.round(size * 0.55));

  // Prevent hydration mismatch by not rendering until mounted
  if (!mounted) {
    return (
      <div 
        className={`relative ${className ?? ""}`} 
        style={containerStyle}
      >
        <div className="absolute inset-0 rounded-full bg-gray-200 animate-pulse"></div>
      </div>
    );
  }

  return (
    <div 
      className={`relative transition-all duration-1000 ease-out ${
        isVisible ? 'opacity-100 scale-100' : 'opacity-0 scale-95'
      } ${className ?? ""}`} 
      style={containerStyle}
    >
      <div className="absolute inset-0 rounded-full animate-spin" style={spinStyle}>
        {/* Disc base gradient */}
        <div
          className="absolute inset-0 rounded-full"
          style={{ background: buildOklchGradient(color) }}
        ></div>

        {/* Grooves overlay with subtle alpha */}
        <div
          className="absolute inset-0 rounded-full opacity-60"
          style={{ background: buildOklchGrooveGradient(color) }}
        ></div>

        {/* Vinyl grooves (thicker guide rings) */}
        <div className="absolute inset-3 rounded-full border-2 border-black/15"></div>
        <div className="absolute inset-9 rounded-full border-2 border-black/10"></div>
        <div className="absolute inset-[3.75rem] rounded-full border-2 border-black/10"></div>
        <div className="absolute inset-[5.25rem] rounded-full border-2 border-black/15"></div>

        {/* Center label / hole */}
        <div
          className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full overflow-hidden ring-2 ring-black/20"
          style={{ width: centerSize, height: centerSize, background: darkCss }}
        >
          {albumArt ? (
            <Image src={albumArt} alt="Album art" fill sizes={`${centerSize}px`} className="object-cover scale-110" />
          ) : null}
        </div>
      </div>
    </div>
  );
}

