import { NextResponse } from "next/server";
import { z } from "zod";
import { searchAlbums, SpotifyError } from "@/features/spotify/services/spotify";

const querySchema = z.object({
  q: z.string().trim().min(1, "Query parameter is required and must not be empty"),
});

// Album search for the search page. Returns Spotify's simplified album objects.
export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const parsed = querySchema.safeParse({ q: searchParams.get("q") ?? "" });

  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid request" },
      { status: 400 }
    );
  }

  try {
    const results = await searchAlbums(parsed.data.q);
    return NextResponse.json(
      { results },
      // Short shared cache: Spotify's terms allow only temporary caching.
      { headers: { "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400" } }
    );
  } catch (error) {
    const status = error instanceof SpotifyError ? error.status : 502;
    const message = error instanceof SpotifyError ? error.message : "Search failed";
    return NextResponse.json({ error: message }, { status });
  }
}
