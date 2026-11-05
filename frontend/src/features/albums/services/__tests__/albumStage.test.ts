/**
 * albumStageFromAlbum — album page stage view-model.
 *
 * Proves a cached visual is passed through, and that a metadata-only row
 * or a null album becomes the neutral gray stage with no center art.
 *
 * Out of scope: Discogs fetches, R2 uploads, and page markup.
 */
import { describe, it, expect } from "vitest";
import type { Album } from "@/generated/prisma/client";
import { buildOklchGradient } from "@/shared/lib/color";
import { albumStageFromAlbum, NEUTRAL_VINYL_COLOR } from "../albumStage";
import { WHITE_TEXT_MAX_LIGHTNESS } from "../albumStage";

function metadataAlbum(): Album {
  return {
    id: "album_1",
    discogsMasterId: 123,
    discogsReleaseId: null,
    title: "Test",
    artist: "Artist",
    artworkUrl: "https://i.discogs.com/example.jpg",
    cachedAt: new Date("2026-10-01T00:00:00.000Z"),
    dominantColor: null,
    cachedArtworkUrl: null,
    visualCachedAt: null,
  } as Album;
}

function visualAlbum(): Album {
  return {
    ...metadataAlbum(),
    dominantColor: "#e02040",
    cachedArtworkUrl: "https://cdn.example/albums/album_1.jpg?v=1",
    visualCachedAt: new Date("2026-10-06T00:00:00.000Z"),
  };
}

describe("albumStageFromAlbum", () => {
  it("passes through a cached color, artwork URL, and matching gradient", () => {
    const album = visualAlbum();

    const stage = albumStageFromAlbum(album);

    expect(stage.color).toBe("#e02040");
    expect(stage.albumArt).toBe("https://cdn.example/albums/album_1.jpg?v=1");
    expect(stage.background).toBe(buildOklchGradient("#e02040", {maxLightness: WHITE_TEXT_MAX_LIGHTNESS}));
  });

  it("uses the neutral stage when the row has no visual", () => {
    const stage = albumStageFromAlbum(metadataAlbum());

    expect(stage.color).toBe(NEUTRAL_VINYL_COLOR);
    expect(stage.color).toBe("#808080");
    expect(stage.albumArt).toBeUndefined();
    expect(stage.background).toBe(buildOklchGradient(NEUTRAL_VINYL_COLOR, {maxLightness: WHITE_TEXT_MAX_LIGHTNESS}));
  });

  it("uses the neutral stage when the album is null", () => {
    const stage = albumStageFromAlbum(null);

    expect(stage).toEqual({
      color: NEUTRAL_VINYL_COLOR,
      albumArt: undefined,
      background: buildOklchGradient(NEUTRAL_VINYL_COLOR, {maxLightness: WHITE_TEXT_MAX_LIGHTNESS}),
    });
  });

  it("darkens the background for a light album but keeps the vinyl color", () => {
    const stage = albumStageFromAlbum({ ...visualAlbum(), dominantColor: "#ffd400" });
  
    expect(stage.color).toBe("#ffd400");                              // vinyl: true color
    expect(stage.background).not.toBe(buildOklchGradient("#ffd400")); // backdrop: capped
  });
  
});