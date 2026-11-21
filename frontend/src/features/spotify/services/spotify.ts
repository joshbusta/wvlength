import "server-only";

import { env } from "@/config/env";
import type { SpotifyAlbum, SpotifyFullAlbum, SpotifySearchResponse } from "../types";

// Development-mode apps get at most 10 search results per call.
const SEARCH_LIMIT = 10;
// Refresh a minute early so a token never expires mid-request.
const EXPIRY_MARGIN_MS = 60_000;

export class SpotifyError extends Error {
    constructor(
        message: string,
        readonly status: number,
    ) {
        super(message);
        this.name = "SpotifyError";
    }
}

// Client Credentials token (app-level, no user), cached per server instance.
// Tokens last an hour.
let token: { value: string; expiresAt: number } | null = null;

async function getToken(): Promise<string> {
    if (token && Date.now() < token.expiresAt) return token.value;

    const credentials = Buffer.from(`${env.spotify.clientId}:${env.spotify.clientSecret}`).toString("base64");
    const res = await fetch("https://accounts.spotify.com/api/token", {
        method: "POST",
        headers: {
            Authorization: `Basic ${credentials}`,
            "Content-Type": "application/x-www-form-urlencoded",
        },
        body: "grant_type=client_credentials",
        cache: "no-store",
    });
    if (!res.ok) throw new SpotifyError(`Spotify token error: ${res.status}`, res.status);

    const data = (await res.json()) as { access_token: string; expires_in: number };
    token = { value: data.access_token, expiresAt: Date.now() + data.expires_in * 1000 - EXPIRY_MARGIN_MS };
    return token.value;
}

async function spotifyGet<T>(path: string, params: Record<string, string>): Promise<T> {
    const url = new URL(`https://api.spotify.com/v1/${path}`);
    for (const [key, value] of Object.entries(params)) url.searchParams.set(key, value);

    const res = await fetch(url.toString(), {
        headers: { Authorization: `Bearer ${await getToken()}` },
        cache: "no-store",
    });
    if (!res.ok) {
        const message = res.status === 429 ? "Rate limit exceeded. Please try again later." : `Spotify API error: ${res.status}`;
        throw new SpotifyError(message, res.status);
    }
    return res.json() as Promise<T>;
}

/**
 * Album search, in Spotify's order. Editions with the same name and artists
 * (explicit and clean, for example) collapse to the first one, since they're
 * the same album for us.
 */
export async function searchAlbums(query: string): Promise<SpotifyAlbum[]> {
    const data = await spotifyGet<SpotifySearchResponse>("search", {
        q: query,
        type: "album",
        limit: String(SEARCH_LIMIT),
    });

    const seen = new Set<string>();
    return data.albums.items.filter((album) => {
        const key = `${album.name.toLowerCase()}|${album.artists.map((a) => a.id).join(",")}`;
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
    });
}

/** One album, including its UPC barcode (`external_ids.upc`) for MusicBrainz matching. */
export async function getAlbum(id: string): Promise<SpotifyFullAlbum> {
    return spotifyGet<SpotifyFullAlbum>(`albums/${encodeURIComponent(id)}`, {});
}
