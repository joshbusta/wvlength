# Albums Feature

This feature handles album data fetching, enrichment, and color processing.

## Structure

- **hooks/** - React hooks for album functionality
  - `useAlbums.ts` - Unified hook for fetching albums (cache-first, Billboard fallback)
  - `useAlbumColors.ts` - Processes albums to extract dominant colors
  - `useBillboardAlbums.ts` - Fetches Billboard 200 top albums
  - `useAlbumColorProcessing.ts` - Legacy hook (kept for compatibility)

- **services/** - Business logic and data fetching
  - `billboard.ts` - Billboard 200 API integration
  - `colorExtraction.ts` - Album image color processing

- **types.ts** - TypeScript type definitions for albums

## Usage

```typescript
import { useAlbums } from '@/features/albums/hooks/useAlbums';
import { useAlbumColors } from '@/features/albums/hooks/useAlbumColors';

function MyComponent() {
  const { albums, isLoading } = useAlbums();
  const { queue, activeItem } = useAlbumColors(albums);
  
  // Use albums and color queue...
}
```

## Data Flow

1. `useAlbums` checks cache first
2. If cache is empty, falls back to Billboard 200
3. Billboard albums are enriched with Discogs data
4. `useAlbumColors` processes album images to extract colors
5. Colors are used for visualizer gradient

