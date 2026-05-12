# Discogs Feature

This feature handles Discogs API integration, image caching, and album enrichment.

## Structure

- **components/** - React components
  - `DiscogsCacheProvider.tsx` - Context provider for cached Discogs images

- **hooks/** - React hooks
  - `useDiscogsSearch.ts` - Search and cache Discogs album data

- **services/** - Business logic and API clients
  - `discogsApi.ts` - Discogs API client
  - `discogsEnrichment.ts` - Album enrichment with Discogs data
  - `imageCache.ts` - Image caching utilities
  - `discogsCache/` - Cache management utilities

- **types.ts** - TypeScript type definitions for Discogs API

## Usage

### Using the Cache Provider

```typescript
import { useDiscogsCache } from '@/features/discogs/components/DiscogsCacheProvider';

function MyComponent() {
  const { cachedImages, existsMaster } = useDiscogsCache();
  
  if (existsMaster(123456)) {
    return <img src={cachedImages['master_123456']} />;
  }
}
```

### Enriching Albums

```typescript
import { enrichAlbumsWithDiscogs } from '@/features/discogs/services/discogsEnrichment';

const enrichedAlbums = await enrichAlbumsWithDiscogs(albums);
```

## Caching Strategy

1. Images are downloaded and cached locally in `/public/discogs/`
2. Cache is loaded on app initialization
3. New images are cached as they are discovered
4. Cache is persisted across sessions

