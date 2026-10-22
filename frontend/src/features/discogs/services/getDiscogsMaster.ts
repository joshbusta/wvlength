import "server-only";

import { env } from "@/config/env";
import type { DiscogsMaster, DiscogsRelease, DiscogsSearchResponse } from "../types";

export class DiscogsMasterError extends Error {
    constructor(
        message: string,
        readonly status: number,
    ) {
        super(message);
        this.name = "DiscogsMasterError";
    }
}

async function discogsGet<T>(url: URL): Promise <T> {
    if (env.discogs.consumerKey && env.discogs.consumerSecret) {
        url.searchParams.set("key", env.discogs.consumerKey);
        url.searchParams.set("secret", env.discogs.consumerSecret);
    }

    const res = await fetch(url.toString(), {
        headers: {
            "User-Agent": "wvlength/1.0.0",
            Accept: "application/json",
        },
        cache: "no-store",
    });

    if (!res.ok) {
        const message = res.status === 429 ? "Rate limit exceeded. Please try again later." : `Discogs API error: ${res.status}`;
        throw new DiscogsMasterError(message, res.status);
    }

    return res.json() as Promise<T>;
}

export async function getDiscogsMaster(masterId: number): Promise<DiscogsMaster> {
    return discogsGet<DiscogsMaster>(
        new URL(`https://api.discogs.com/masters/${masterId}`),
    );
    
}

export async function getDiscogsRelease(releaseId: number): Promise<DiscogsRelease> {
    return discogsGet<DiscogsRelease>(
        new URL(`https://api.discogs.com/releases/${releaseId}`),
    );
}
    

export async function searchDiscogsId(
    name: string,
    artist: string,
    type: "master" | "release",
): Promise<number | null> {
    const url = new URL("https://api.discogs.com/database/search");
    url.searchParams.set("q", `${name}, ${artist}`);
    url.searchParams.set("type", type);
    url.searchParams.set("per_page", "5");


    const data = await discogsGet<DiscogsSearchResponse>(url);
    return data.results[0]?.id ?? null;
}

export function searchDiscogsMasterId(name: string, artist: string) {
    return searchDiscogsId(name, artist, "master");
}