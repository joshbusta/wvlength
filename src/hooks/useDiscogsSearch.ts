"use client";

import { useEffect, useMemo, useRef, useState } from 'react';
import { DiscogsMaster, DiscogsSearchResult } from '@/lib/discogs';
import { discogsApi } from '@/lib/discogsApi';
import { cacheDiscogsImage, shouldCacheImage } from '@/lib/imageCache';
import { useDiscogsCache } from '@/components/DiscogsCacheProvider';

interface UseDiscogsSearchResult {
  loading: boolean;
  error: string | null;
  results: DiscogsSearchResult[];
  masterData?: DiscogsMaster;
}

class RateLimitedQueue {
  private queue: Array<() => Promise<void>> = [];
  private processing = false;
  private delayMs: number;
  private processedKeys = new Set<string>();

  constructor(delayMs: number) {
    this.delayMs = delayMs;
  }

  add(task: () => Promise<void>, key?: string) {
    if (key && this.processedKeys.has(key)) {
      return Promise.resolve();
    }
    if (key) {
      this.processedKeys.add(key);
      setTimeout(() => this.processedKeys.delete(key), 30000);
    }
    return new Promise<void>((resolve, reject) => {
      this.queue.push(async () => {
        try {
          await task();
          resolve();
        } catch (e) {
          reject(e);
        }
      });
      this.process();
    });
  }

  private async process() {
    if (this.processing || this.queue.length === 0) return;
    this.processing = true;
    while (this.queue.length > 0) {
      const task = this.queue.shift();
      if (task) {
        try {
          await task();
        } catch {
          // swallow; caller already handled
        }
        if (this.queue.length > 0) {
          await new Promise((r) => setTimeout(r, this.delayMs));
        }
      }
    }
    this.processing = false;
  }
}

export function useDiscogsSearch(albumTitle: string, artistName: string): UseDiscogsSearchResult {
  const { existsMaster, existsThumb, addCachedMaster } = useDiscogsCache();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [results, setResults] = useState<DiscogsSearchResult[]>([]);
  const [masterData, setMasterData] = useState<DiscogsMaster | undefined>(undefined);

  // stable queue instance
  const queueRef = useRef<RateLimitedQueue | null>(null);
  if (!queueRef.current) queueRef.current = new RateLimitedQueue(2000);

  useEffect(() => {
    const run = async () => {
      if (!albumTitle || !artistName) return;
      setLoading(true);
      setError(null);
      try {
        const key = `${albumTitle}|${artistName}`;
        await queueRef.current!.add(async () => {
          const query = `${albumTitle}, ${artistName}`;
          const search = await discogsApi.search(query);
          const found: DiscogsSearchResult[] = search.results || [];
          setResults(found);

          if (!found.length) return;
          const candidates = [...found].sort((a, b) => {
            const aHas = (a.thumb ? 1 : 0) + (a.cover_image ? 1 : 0);
            const bHas = (b.thumb ? 1 : 0) + (b.cover_image ? 1 : 0);
            return bHas - aHas;
          });
          console.debug('[Discogs] Candidates for', { query, count: candidates.length, ids: candidates.slice(0, 5).map(c => c.id) });

          let savedAny = false;
          for (const candidate of candidates.slice(0, 5)) {
            if (!candidate.id) continue;
            let saved = false;
            console.debug('[Discogs] Evaluating candidate', { id: candidate.id, hasThumb: !!candidate.thumb, hasCover: !!candidate.cover_image });

            if (existsMaster(candidate.id)) {
              console.debug('[Discogs] Master already cached locally', { id: candidate.id });
              saved = true;
            }
            if (existsThumb(candidate.id)) {
              console.debug('[Discogs] Thumb already cached locally', { id: candidate.id });
              saved = true;
            }

            if (!existsMaster(candidate.id)) {
              try {
                console.debug('[Discogs] Fetching master to obtain primary image', { id: candidate.id });
                const master = await discogsApi.getMaster(candidate.id);
                setMasterData(master);
                const primary = master.images?.find((i: any) => i.type === 'primary') || master.images?.[0];
                if (!master.images?.length) {
                  console.debug('[Discogs] No images available on master; skipping', { id: candidate.id });
                }
                if (primary?.uri && shouldCacheImage(primary.uri)) {
                  const cached = await cacheDiscogsImage(primary.uri, candidate.id);
                  addCachedMaster(candidate.id, cached.localPath);
                  console.debug('[Discogs] Cached master image', { id: candidate.id, localPath: cached.localPath });
                  saved = true;
                } else {
                  if (primary?.uri) {
                    console.debug('[Discogs] Primary image URI not allowed by shouldCacheImage; skipping', { id: candidate.id, uri: primary.uri });
                  } else {
                    console.debug('[Discogs] No primary image URI found on master; skipping', { id: candidate.id });
                  }
                }
              } catch {
                // ignore
              }
            }

            // Do not cache thumbnails; only cache master/full-size images.
            // We still use existing cached thumbnails if present via existsThumb above.
            if (!existsThumb(candidate.id)) {
              const t = candidate.thumb || candidate.cover_image;
              if (t) {
                console.debug('[Discogs] Skipping thumbnail caching by policy (thumb-only available)', { id: candidate.id });
              }
            }

            if (saved) {
              savedAny = true;
              break;
            }
          }
          if (!savedAny) {
            console.debug('[Discogs] No candidate resulted in cached master image for query', { query });
          }
        }, key);
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Failed to fetch Discogs data');
      } finally {
        setLoading(false);
      }
    };
    run();
  }, [albumTitle, artistName, existsMaster, existsThumb, addCachedMaster]);

  return useMemo(() => ({ loading, error, results, masterData }), [loading, error, results, masterData]);
}


