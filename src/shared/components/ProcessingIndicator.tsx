"use client";

import { useEffect, useState } from "react";

/**
 * Processing indicator component for ongoing operations
 * Shows a subtle notification during background processing with smooth transitions
 */

export type ProcessingIndicatorProps = {
  isVisible?: boolean;
};

export function ProcessingIndicator({ isVisible = true }: ProcessingIndicatorProps) {
  const [shouldRender, setShouldRender] = useState(false);
  const [isAnimatingIn, setIsAnimatingIn] = useState(false);

  useEffect(() => {
    if (isVisible) {
      // Mount and trigger animation
      setShouldRender(true);
      // Small delay to ensure the element is in DOM before animating
      setTimeout(() => setIsAnimatingIn(true), 10);
    } else {
      // Trigger fade out
      setIsAnimatingIn(false);
      // Wait for animation to complete before unmounting
      const timer = setTimeout(() => setShouldRender(false), 300);
      return () => clearTimeout(timer);
    }
  }, [isVisible]);

  if (!shouldRender) return null;

  return (
    <div 
      className={`fixed bottom-8 right-8 z-50 transition-all duration-300 ease-in-out ${
        isAnimatingIn 
          ? 'opacity-100 translate-y-0' 
          : 'opacity-0 translate-y-2'
      }`}
    >
      <div className="bg-gray-800/90 backdrop-blur-sm rounded-lg px-6 py-4 shadow-xl border border-gray-700/50">
        <div className="flex items-center space-x-3">
          <div className="w-4 h-4 bg-blue-500 rounded-full animate-pulse"></div>
          <span className="text-white text-sm font-medium"></span>
        </div>
      </div>
    </div>
  );
}
