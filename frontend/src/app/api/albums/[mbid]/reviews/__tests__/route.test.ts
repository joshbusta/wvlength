import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("server-only", () => ({}));

import { POST } from "../route";
import { MusicBrainzError } from "@/features/musicbrainz/services/musicbrainz";

const MBID = "3c38c1ce-6fe4-4b72-966c-5d8f8d90a86b";

const mockGetCurrentUser = vi.fn();
const mockReviewCreate = vi.fn();
const mockEnsureReleaseGroupCached = vi.fn();

vi.mock("@/features/auth/getCurrentUser", () => ({
  getCurrentUser: (...args: unknown[]) => mockGetCurrentUser(...args),
}));

vi.mock("@/shared/lib/db", () => ({
  prisma: {
    review: {
      create: (...args: unknown[]) => mockReviewCreate(...args),
    },
  },
}));

vi.mock("@/features/albums/services/ensureAlbumCached", () => ({
  ensureReleaseGroupCached: (...args: unknown[]) => mockEnsureReleaseGroupCached(...args),
}));

function params(mbid: string) {
  return { params: Promise.resolve({ mbid }) };
}

function post(body: unknown, mbid = MBID) {
  return POST(
    new Request(`http://localhost/api/albums/${mbid}/reviews`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }),
    params(mbid),
  );
}

function createdReview(
  overrides: Partial<{
    id: string;
    rating: number | null;
    body: string | null;
    isFirstListen: boolean;
  }> = {},
) {
  const now = new Date("2026-01-15T12:00:00.000Z");
  return {
    id: "review_1",
    rating: 8,
    body: "Solid",
    isFirstListen: true,
    createdAt: now,
    updatedAt: now,
    user: { id: "user_1", username: "josue", image: null },
    ...overrides,
  };
}

function p2002() {
  return Object.assign(new Error("Unique constraint failed"), { code: "P2002" });
}

describe("POST /api/albums/[mbid]/reviews", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns 400 for an ID that isn't an MBID", async () => {
    const response = await post({}, "8883");
    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toEqual({ error: "Invalid album ID" });
  });

  it("returns 401 when unauthenticated", async () => {
    mockGetCurrentUser.mockResolvedValueOnce(null);
    const response = await post({ rating: 8 });
    expect(response.status).toBe(401);
    await expect(response.json()).resolves.toEqual({ error: "Unauthorized" });
  });

  it("returns 400 for validation errors", async () => {
    mockGetCurrentUser.mockResolvedValueOnce({ id: "user_1" });
    const response = await post({ rating: 99 });
    expect(response.status).toBe(400);
    const data = await response.json();
    expect(data.error).toBe("Validation failed");
    expect(mockEnsureReleaseGroupCached).not.toHaveBeenCalled();
  });

  it("returns 201 for a full review on the album's row", async () => {
    mockGetCurrentUser.mockResolvedValueOnce({ id: "user_1" });
    mockEnsureReleaseGroupCached.mockResolvedValueOnce({ id: "album_1", musicbrainzReleaseGroupId: MBID });
    mockReviewCreate.mockResolvedValueOnce(createdReview());

    const response = await post({ rating: 8, body: "Solid", isFirstListen: true });

    expect(response.status).toBe(201);
    expect(mockEnsureReleaseGroupCached).toHaveBeenCalledWith(MBID);
    expect(mockReviewCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: {
          userId: "user_1",
          albumId: "album_1",
          rating: 8,
          body: "Solid",
          isFirstListen: true,
        },
      }),
    );
    const data = await response.json();
    expect(data.review.id).toBe("review_1");
    expect(data.review.rating).toBe(8);
  });

  it("returns 201 for listen-only create (null rating and body)", async () => {
    mockGetCurrentUser.mockResolvedValueOnce({ id: "user_1" });
    mockEnsureReleaseGroupCached.mockResolvedValueOnce({ id: "album_1" });
    mockReviewCreate.mockResolvedValueOnce(createdReview({ rating: null, body: null }));

    const response = await post({ rating: null, body: null });

    expect(response.status).toBe(201);
    expect(mockReviewCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ rating: null, body: null, isFirstListen: true }),
      }),
    );
    const data = await response.json();
    expect(data.review.rating).toBeNull();
    expect(data.review.body).toBeNull();
  });

  it("returns 409 when the user already reviewed the album", async () => {
    mockGetCurrentUser.mockResolvedValueOnce({ id: "user_1" });
    mockEnsureReleaseGroupCached.mockResolvedValueOnce({ id: "album_1" });
    mockReviewCreate.mockRejectedValueOnce(p2002());

    const response = await post({ rating: 7 });

    expect(response.status).toBe(409);
    await expect(response.json()).resolves.toEqual({ error: "You already reviewed this album" });
  });

  it.each([
    [404, 404, "Album not found"],
    [503, 503, "MusicBrainz is busy"],
  ])("maps a MusicBrainz %i to %i", async (upstream, status, message) => {
    mockGetCurrentUser.mockResolvedValueOnce({ id: "user_1" });
    mockEnsureReleaseGroupCached.mockRejectedValueOnce(new MusicBrainzError("x", upstream));

    const response = await post({ rating: 8 });

    expect(response.status).toBe(status);
    expect((await response.json()).error).toContain(message);
    expect(mockReviewCreate).not.toHaveBeenCalled();
  });
});
