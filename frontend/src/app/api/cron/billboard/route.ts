import { NextResponse } from "next/server";
import { refreshBillboardChart } from "@/features/albums/services/refreshBillboardChart";

export const maxDuration = 300; // MusicBrainz allows one request a second, and often needs retries

export async function GET(req: Request) {
    const secret = process.env.CRON_SECRET;
    const header = req.headers.get("authorization");

    if (!secret || header !== `Bearer ${secret}`) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    await refreshBillboardChart();
    return NextResponse.json({ ok: true });
}