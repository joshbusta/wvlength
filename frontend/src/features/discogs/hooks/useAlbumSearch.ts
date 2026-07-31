"use client";

import { useEffect, useState } from "react";
import { discogsApi } from "@/features/discogs/services/discogsApi";
import type { DiscogsSearchResult } from "@/features/discogs/types";

export function useAlbumSearch(query: string) {
    const [results, setResults] = useState<DiscogsSearchResult[]>([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    useEffect( () => {
        const q = query.trim();
        if (q.length < 3) {
            setResults([]);
            setError(null);
            setLoading(false);
            return;
        }

        let cancelled = false;
        const timer = setTimeout(async () => {
            setLoading(true);
            setError(null);
            try {
                const data = await discogsApi.search(q);
                if (!cancelled) setResults(data.results ?? []);
            } catch (e) {
                if (!cancelled) {
                    setResults([]);
                    setError(e instanceof Error ? e.message: "Search failed");
                }
            } finally {
                if (!cancelled) setLoading(false);
            }
        }, 300);

        return () => {
            cancelled = true;
            clearTimeout(timer);
        };
    }, [query]);

    return {results, loading, error};
}