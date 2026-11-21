"use client";

import { useEffect, useState } from "react";
import type { SpotifyAlbum } from "@/features/spotify/types";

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

/**
 * The 300px cover. Spotify lists images largest first (640, 300, 64); 300 stays
 * sharp on the 56px search vinyl on 2x screens.
 */
export function spotifyThumb(album: SpotifyAlbum): string | undefined {
    return (album.images.find((image) => image.width === 300) ?? album.images[0])?.url;
}

/**
 * Colors for search results, keyed by Spotify album id. Runs after results render,
 * so search speed is unaffected; each color appears as soon as it resolves.
 * Albums without a cover get none.
 */
export function useThumbColors(results: SpotifyAlbum[]) {
    const [colors, setColors] = useState<Record<string, string>>({});

    useEffect(() => {
        for (const result of results) {
            const thumb = spotifyThumb(result);
            if (!thumb) continue;

            fetchThumbColor(thumb).then((color) => {
                if (color) setColors((prev) => (prev[result.id] === color ? prev : { ...prev, [result.id]: color }));
            });
        }
    }, [results]);

    return colors;
}
