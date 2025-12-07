/**
 * Processing indicator component for ongoing operations
 * Shows a subtle notification during background processing
 */

export function ProcessingIndicator() {
  return (
    <div className="fixed bottom-8 right-8 z-50">
      <div className="bg-gray-800 bg-opacity-90 backdrop-blur-sm rounded-lg px-6 py-4 shadow-xl border border-gray-700">
        <div className="flex items-center space-x-3">
          <div className="w-4 h-4 bg-blue-500 rounded-full animate-pulse"></div>
          <span className="text-white text-sm font-medium">Processing colors...</span>
        </div>
      </div>
    </div>
  );
}

