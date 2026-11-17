import { NextResponse } from "next/server";
import { z } from "zod";
import { getThumbColor } from "@/features/albums/services/thumbColor";

// Only Discogs' image CDN, so this route can't be used to fetch arbitrary URLs.
const querySchema = z.object({
  u: z.string().refine((value) => {
    try {
      const url = new URL(value);
      return url.protocol === "https:" && url.hostname === "i.discogs.com";
    } catch {
      return false;
    }
  }, "u must be an https://i.discogs.com image URL"),
});

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const parsed = querySchema.safeParse({ u: searchParams.get("u") ?? "" });

  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid request" },
      { status: 400 }
    );
  }

  try {
    const color = await getThumbColor(parsed.data.u);
    // Discogs image URLs are content-addressed, so a color never goes stale.
    return NextResponse.json(
      { color },
      { headers: { "Cache-Control": "public, max-age=31536000, immutable" } }
    );
  } catch {
    return NextResponse.json({ error: "Could not read thumbnail color" }, { status: 502 });
  }
}
