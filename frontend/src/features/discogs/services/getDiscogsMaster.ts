import "server-only";

import { env } from "@/config/env";
import type { DiscogsMaster } from "../types";

export class DiscogsMasterError extends Error {
    constructor(
        message: string,
        readonly status: number,
    ) {
        super(message);
        this.name = "DiscogsMasterError";
    }
}

export async function getDiscogsMaster(masterId: number): Promise<DiscogsMaster> {
    const url = new URL(`https://api.discogs.com/masters/${masterId}`);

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

    return res.json() as Promise<DiscogsMaster>;
}