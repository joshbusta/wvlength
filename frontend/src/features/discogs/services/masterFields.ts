import type { DiscogsMaster } from "@/features/discogs/types";

export function primaryArtwork(master: DiscogsMaster): string | null {
  return (
    master.images?.find((image) => image.type === "primary")?.uri ??
    master.images?.[0]?.uri ??
    null
  );
}

export function primaryArtist(master: DiscogsMaster): string {
  return (
    master.artists?.map((a) => a.name).filter(Boolean).join(", ") ||
    "Unknown artist"
  );
}