"use client";

import { useEffect, useState } from "react";
import type { SpotifyAlbum } from "@/features/spotify/types";

export function useAlbumSearch(query: string) {
    const [results, setResults] = useState<SpotifyAlbum[]>([]);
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
                const res = await fetch(`/api/spotify?q=${encodeURIComponent(q)}`);
                if (!res.ok) throw new Error(`Search failed: ${res.status}`);
                const data: { results: SpotifyAlbum[] } = await res.json();
                if (!cancelled) setResults(data.results);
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