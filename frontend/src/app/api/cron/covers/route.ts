import { NextResponse } from "next/server";
import { recheckCovers } from "@/features/albums/services/recheckCovers";

export const maxDuration = 300; // up to 30 cover downloads, plus MusicBrainz at one request a second

export async function GET(req: Request) {
    const secret = process.env.CRON_SECRET;
    const header = req.headers.get("authorization");

    if (!secret || header !== `Bearer ${secret}`) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    await recheckCovers();
    return NextResponse.json({ ok: true });
}
