"use client";

import { useEffect, useRef, useState } from "react";

interface SoundWaveProps {
  amplitude: number;
  frequency: number;
  phase: number;
  color: string;
}

const SoundWave: React.FC<SoundWaveProps> = ({ amplitude, frequency, phase, color }) => {
  const pathRef = useRef<SVGPathElement>(null);
  
  useEffect(() => {
    if (!pathRef.current) return;
    
    const animate = () => {
      const path = pathRef.current;
      if (!path) return;
      
      const time = Date.now() * 0.003; // Increased from 0.001 to 0.003 for 3x speed
      const points: string[] = [];
      
      // Generate soundwave points across full width, starting further left
      for (let x = -1000; x <= 1800; x += 2) {
        const y = 50 + Math.sin((x * frequency * 0.006) + time + phase) * amplitude;
        points.push(`${x},${y}`);
      }
      
      const pathData = `M ${points.join(' L ')}`;
      path.setAttribute('d', pathData);
    };
    
    const interval = setInterval(animate, 8); // 120fps for smoother, faster animation
    return () => clearInterval(interval);
  }, [amplitude, frequency, phase]);
  
  return (
    <path
      ref={pathRef}
      stroke={color}
      strokeWidth="2"
      fill="none"
      strokeLinecap="round"
    />
  );
};

const AnimatedLogo: React.FC = () => {
  const [isVisible, setIsVisible] = useState(false);
  const [viewBox, setViewBox] = useState("0 0 2300 200");
  
  useEffect(() => {
    setIsVisible(true);
    
    const updateViewBox = () => {
      const screenWidth = window.innerWidth;
      if (screenWidth < 640) { // mobile
        setViewBox("1125 0 1500 200");
      } else if (screenWidth < 1024) { // tablet
        setViewBox("525 0 1900 200");
      } else { // desktop
        setViewBox("0 0 2300 200");
      }
    };
    
    updateViewBox();
    window.addEventListener('resize', updateViewBox);
    return () => window.removeEventListener('resize', updateViewBox);
  }, []);
  
  return (
    <div className="relative w-full h-32">
      {/* SVG container for the entire logo */}
      <svg
        width="2300"
        height="128"
        viewBox={viewBox}
        preserveAspectRatio="xMidYMid meet"
        className={`transition-all duration-1000 ease-out ${
          isVisible ? 'opacity-100 scale-100' : 'opacity-0 scale-95'
        }`}
      >
        {/* Single flowing soundwave for "wv" */}
        <g className="transition-all duration-1000 delay-300">
          <SoundWave
            amplitude={40}
            frequency={20}
            phase={0}
            color="#ffffff"
          />
        </g>
        
        {/* "Length" text */}
        <text
          x="1800"
          y="90"
          className="text-4xl fill-white"
          style={{
            fontFamily: 'var(--font-arlon)',
            fontWeight: 100, // Thin; without it the browser would pick UltraLight
            fontSize: '120px',
            letterSpacing: '-0.1em',
            opacity: isVisible ? 1 : 0,
            transition: 'opacity 1s ease-out 0.8s'
          }}
        >
          LENGTH
        </text>
      </svg>
    </div>
  );
};

export default AnimatedLogo;

