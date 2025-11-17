# Project Structure Refactoring Plan

## Executive Summary

Your project has grown organically, leading to scattered responsibilities and complex data flows. This document outlines a systematic refactoring to improve maintainability, testability, and developer experience.

---

## Current Issues

### 1. **Convoluted Data Flow** 🔄
- Data passes through 5+ layers before reaching UI
- Hard to trace where data originates or transforms
- Multiple components managing the same state

### 2. **Anti-Patterns** ⚠️
- `AlbumDataCollector`: Component that returns `null` (should be a hook)
- `AlbumColorQueue`: Mixes data fetching, caching, and processing
- Deep prop drilling with callback functions
- Excessive console.log statements in production code

### 3. **Scattered Cache Logic** 💾
Cache is spread across 4 files:
- `discogsCache.ts` - Path utilities
- `imageCacheRegistry.ts` - Data transformation  
- `DiscogsCacheProvider.tsx` - State + API calls
- Unclear separation of client vs server code

### 4. **Over-Abstraction** 🎭
- Too many small utility files with single functions
- Hooks that could be combined
- Unnecessary intermediate components

---

## Recommended Structure

```
src/
├── app/
│   ├── api/
│   │   └── discogs/
│   │       ├── route.ts              # Main Discogs proxy
│   │       └── images/
│   │           ├── route.ts          # Image caching
│   │           └── list/
│   │               └── route.ts      # List cached images
│   ├── layout.tsx
│   ├── page.tsx
│   └── globals.css
│
├── features/                         # 🆕 Feature-based organization
│   ├── albums/
│   │   ├── components/
│   │   │   ├── AlbumGrid.tsx
│   │   │   └── AlbumCard.tsx
│   │   ├── hooks/
│   │   │   ├── useAlbums.ts         # Unified album fetching
│   │   │   └── useAlbumColors.ts    # Color extraction
│   │   ├── services/
│   │   │   ├── albumService.ts      # Business logic
│   │   │   └── colorExtraction.ts
│   │   └── types.ts
│   │
│   ├── discogs/
│   │   ├── components/
│   │   │   └── DiscogsCacheProvider.tsx
│   │   ├── hooks/
│   │   │   ├── useDiscogsCache.ts
│   │   │   └── useDiscogsSearch.ts
│   │   ├── services/
│   │   │   ├── discogsApi.ts
│   │   │   └── discogsCache.ts      # Unified cache logic
│   │   └── types.ts
│   │
│   └── visualizer/
│       ├── components/
│       │   ├── ColorQueue.tsx
│       │   └── Vinyl.tsx
│       └── hooks/
│           └── useScrollGradient.ts
│
├── shared/                           # Shared utilities
│   ├── components/
│   │   └── AnimatedLogo.tsx
│   ├── hooks/
│   │   └── useScrollPosition.ts
│   ├── lib/
│   │   └── color/                   # Keep existing color lib
│   │       ├── analysis.ts
│   │       ├── extraction.ts
│   │       ├── gradients.ts
│   │       ├── hex.ts
│   │       ├── oklch.ts
│   │       ├── sorting.ts
│   │       ├── types.ts
│   │       └── index.ts
│   └── utils/
│       ├── fetch.ts
│       └── logger.ts                # Replace console.log
│
└── types/                           # Global types only
    └── global.d.ts
```

---

## Key Improvements

### 1. **Feature-Based Organization** 📁

**Before:** Files organized by type (components/, hooks/, lib/)
**After:** Files organized by feature (albums/, discogs/, visualizer/)

**Benefits:**
- Related code lives together
- Easier to find and modify features
- Natural boundaries for testing
- Clearer ownership

### 2. **Simplified Data Flow** ⚡

**Before:**
```
Page → AlbumColorQueue → TrendingAlbums → useDiscogsData → AlbumDataCollector → useDiscogsSearch
```

**After:**
```
Page → useAlbums (custom hook)
     → Components consume state directly
```

**Implementation:**
```typescript
// features/albums/hooks/useAlbums.ts
export function useAlbums() {
  const { cachedAlbums, isLoadingCache } = useDiscogsCache();
  const { billboardAlbums, isLoadingBillboard } = useBillboardAlbums();
  
  // Unified logic: prefer cache, fallback to Billboard
  const albums = cachedAlbums.length > 0 ? cachedAlbums : billboardAlbums;
  const isLoading = cachedAlbums.length === 0 && (isLoadingCache || isLoadingBillboard);
  
  return { albums, isLoading };
}

// features/albums/hooks/useAlbumColors.ts
export function useAlbumColors(albums: AlbumData[]) {
  const [queue, setQueue] = useState<QueueItem[]>([]);
  
  useEffect(() => {
    processAlbumsForColors(albums).then(setQueue);
  }, [albums]);
  
  return { queue };
}
```

**Then in Page:**
```typescript
export default function Home() {
  const { albums, isLoading } = useAlbums();
  const { queue } = useAlbumColors(albums);
  const [active, setActive] = useState<QueueItem | null>(queue[0]);
  
  if (isLoading) return <Loading />;
  
  return (
    <main>
      <ColorQueue queue={queue} onChangeTop={setActive} />
      <Vinyl color={active?.color} albumArt={active?.albumArt} />
    </main>
  );
}
```

### 3. **Unified Cache Service** 💾

Consolidate cache logic into a single service:

```typescript
// features/discogs/services/discogsCache.ts

export class DiscogsCacheService {
  // Server-side methods (use 'server-only' package)
  static getFilePath(id: string): string { }
  static getCacheDir(): string { }
  static listCachedImages(): Promise<CacheEntry[]> { }
  
  // Client-side methods
  static getImageUrl(id: string, type: 'master' | 'thumb'): string { }
  static isLocalImage(url: string): boolean { }
  
  // Shared methods
  static extractId(filename: string): string { }
}
```

**Benefits:**
- Single source of truth
- Clear server vs client separation
- Easier to test
- No scattered utilities

### 4. **Remove Anti-Patterns** 🧹

**AlbumDataCollector Component → Hook:**

```typescript
// Before: Component that returns null ❌
<AlbumDataCollector album={album} onCollect={handleData} />

// After: Just use the hook directly ✅
const albumData = useDiscogsSearch(album.name, album.artist);
```

**Simplify TrendingAlbums:**

```typescript
// Before: Complex render prop + callback pattern ❌
<TrendingAlbums onData={(albums) => { /* ... */ }}>
  {(albums) => /* ... */}
</TrendingAlbums>

// After: Simple hook ✅
const { albums, isLoading } = useBillboardAlbums(10);
```

### 5. **Better Type Organization** 📝

**Before:** Types scattered across `types/album.ts`, `types/discogs.ts`
**After:** Co-locate types with features

```typescript
// features/albums/types.ts
export interface Album { }
export interface AlbumData { }

// features/discogs/types.ts
export interface DiscogsSearchResponse { }
export interface DiscogsMaster { }
```

### 6. **Replace Console.log with Logger** 📊

```typescript
// shared/utils/logger.ts
export const logger = {
  debug: (message: string, data?: any) => {
    if (process.env.NODE_ENV === 'development') {
      console.log(`[DEBUG] ${message}`, data);
    }
  },
  info: (message: string, data?: any) => {
    console.info(`[INFO] ${message}`, data);
  },
  warn: (message: string, data?: any) => {
    console.warn(`[WARN] ${message}`, data);
  },
  error: (message: string, error?: any) => {
    console.error(`[ERROR] ${message}`, error);
  }
};

// Usage
logger.debug('Processing albums', { count: albums.length });
```

---

## Migration Strategy

### Phase 1: Foundation (Day 1)
- [ ] Create new folder structure
- [ ] Set up logger utility
- [ ] Create unified DiscogsCacheService

### Phase 2: Core Features (Days 2-3)
- [ ] Move and refactor album-related code
- [ ] Convert AlbumDataCollector to hook
- [ ] Simplify TrendingAlbums
- [ ] Create useAlbums hook

### Phase 3: Cleanup (Day 4)
- [ ] Remove old files
- [ ] Update imports
- [ ] Remove console.log statements
- [ ] Add JSDoc comments

### Phase 4: Polish (Day 5)
- [ ] Add unit tests for key hooks
- [ ] Update documentation
- [ ] Performance audit
- [ ] Code review

---

## Testing Strategy

With the new structure, testing becomes easier:

```typescript
// features/albums/hooks/__tests__/useAlbums.test.ts
import { renderHook } from '@testing-library/react';
import { useAlbums } from '../useAlbums';

describe('useAlbums', () => {
  it('should prefer cached albums over billboard', () => {
    // Mock cache provider
    // Test logic
  });
});
```

---

## Expected Benefits

### Immediate Benefits
- ✅ Easier to locate and modify features
- ✅ Clearer data flow
- ✅ Reduced re-renders
- ✅ Better code organization

### Long-term Benefits
- ✅ Easier onboarding for new developers
- ✅ Better testability
- ✅ Faster feature development
- ✅ Easier to scale and add features
- ✅ Improved performance

---

## Alternative: Minimal Refactoring

If a full refactor is too ambitious, here are **quick wins**:

### Quick Win #1: Consolidate Cache Logic (2 hours)
Merge `discogsCache.ts`, `imageCacheRegistry.ts`, and cache methods from `DiscogsCacheProvider` into one service.

### Quick Win #2: Convert AlbumDataCollector (30 minutes)
Convert the component to a hook, eliminating the "component returns null" anti-pattern.

### Quick Win #3: Simplify Data Flow (1 hour)
Remove `TrendingAlbums` component, use hooks directly in parent.

### Quick Win #4: Add Logger (1 hour)
Create logger utility and replace the most important console.log statements.

### Quick Win #5: Co-locate Types (30 minutes)
Move types next to where they're used most.

---

## Questions to Consider

1. **Do you use any state management library?** (Zustand, Redux)
   - Could simplify prop drilling

2. **Do you have tests?**
   - Refactoring is safer with test coverage

3. **Is this project actively developed?**
   - If yes, incremental refactoring is better
   - If no, you could do a big-bang refactor

4. **What's the team size?**
   - Solo: Can move faster
   - Team: Need buy-in and coordination

---

## Conclusion

Your project isn't badly structured—it's just grown organically. The recommendations above will:
- Make the codebase more maintainable
- Reduce cognitive load when working on features
- Make it easier to onboard new developers
- Improve testability and reliability

**Recommended approach:** Start with the "Quick Wins" to see immediate benefits, then plan the full refactoring if those go well.

