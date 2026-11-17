"use client";

import { useEffect, useState } from "react";
import type { DiscogsSearchResult } from "@/features/discogs/types";

// One request per thumb for the whole session, shared by every query.
// Storing the promise (not the color) also dedupes requests still in flight.
const colorRequests = new Map<string, Promise<string | null>>();

function fetchThumbColor(thumb: string): Promise<string | null> {
    let request = colorRequests.get(thumb);
    if (!request) {
        request = fetch(`/api/thumb-color?u=${encodeURIComponent(thumb)}`)
            .then((res) => (res.ok ? res.json() : null))
            .then((data: { color?: string } | null) => data?.color ?? null)
            .catch(() => null);
        colorRequests.set(thumb, request);
    }
    return request;
}

/** The result's thumb if it's a real Discogs image (not the spacer placeholder). */
export function discogsThumb(result: DiscogsSearchResult): string | undefined {
    return result.thumb?.startsWith("https://i.discogs.com/") ? result.thumb : undefined;
}

/**
 * Colors for search results, keyed by Discogs id. Runs after results render,
 * so search speed is unaffected; each color appears as soon as it resolves.
 * Results without an `i.discogs.com` thumb (Discogs' spacer image) get none.
 */
export function useThumbColors(results: DiscogsSearchResult[]) {
    const [colors, setColors] = useState<Record<number, string>>({});

    useEffect(() => {
        for (const result of results) {
            const thumb = discogsThumb(result);
            if (!thumb) continue;

            fetchThumbColor(thumb).then((color) => {
                if (color) setColors((prev) => (prev[result.id] === color ? prev : { ...prev, [result.id]: color }));
            });
        }
    }, [results]);

    return colors;
}
