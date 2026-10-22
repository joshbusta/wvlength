type DiscogsCredit = {
  images?: { type: string; uri: string }[];
  artists?: { name: string }[];
}

export function primaryArtwork(release: DiscogsCredit): string | null {
  return (
    release.images?.find((image) => image.type === "primary")?.uri ??
    release.images?.[0]?.uri ??
    null
  );
}

export function primaryArtist(release: DiscogsCredit): string {
  return (
    release.artists?.map((a) => a.name).filter(Boolean).join(", ") ||
    "Unknown artist"
  );
}