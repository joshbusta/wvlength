/**
 * Skeleton loader component for initial loading state
 * Provides visual feedback while data is being loaded
 */

export function LoadingSkeleton() {
  return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-gradient-to-b from-gray-900 via-gray-800 to-gray-900 animate-pulse">
      <div className="relative w-96 h-96 mb-8">
        {/* Vinyl skeleton */}
        <div className="w-full h-full rounded-full bg-gray-700 animate-spin-slow" style={{ animationDuration: '3s' }}></div>
      </div>
      
      {/* Logo skeleton */}
      <div className="h-12 w-64 bg-gray-700 rounded-lg mb-4"></div>
      
      {/* Tagline skeleton */}
      <div className="h-6 w-48 bg-gray-700 rounded-lg"></div>
      
      {/* Progress indicator */}
      <div className="mt-8 flex flex-col items-center">
        <div className="w-64 h-2 bg-gray-700 rounded-full overflow-hidden">
          <div className="h-full bg-gradient-to-r from-purple-500 to-blue-500 animate-progress"></div>
        </div>
        <p className="text-gray-400 text-sm mt-4">Loading your albums...</p>
      </div>
    </div>
  );
}

