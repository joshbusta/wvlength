import { describe, it, expect, vi, beforeEach } from "vitest";
import { POST } from "../route";

const mockGetCurrentUser = vi.fn();
const mockAlbumFindUnique = vi.fn();
const mockReviewCreate = vi.fn();
const mockGetDiscogsMaster = vi.fn();
const mockEnsureAlbumCached = vi.fn();

vi.mock("@/features/auth/getCurrentUser", () => ({
  getCurrentUser: (...args: unknown[]) => mockGetCurrentUser(...args),
}));

vi.mock("@/shared/lib/db", () => ({
  prisma: {
    album: {
      findUnique: (...args: unknown[]) => mockAlbumFindUnique(...args),
    },
    review: {
      create: (...args: unknown[]) => mockReviewCreate(...args),
    },
  },
}));

vi.mock("@/features/discogs/services/getDiscogsMaster", () => ({
  getDiscogsMaster: (...args: unknown[]) => mockGetDiscogsMaster(...args),
  DiscogsMasterError: class DiscogsMasterError extends Error {
    constructor(
      message: string,
      readonly status: number,
    ) {
      super(message);
      this.name = "DiscogsMasterError";
    }
  },
}));

vi.mock("@/features/albums/services/ensureAlbumCached", () => ({
  ensureAlbumCached: (...args: unknown[]) => mockEnsureAlbumCached(...args),
}));

function params(masterId: string) {
  return { params: Promise.resolve({ masterId }) };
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

describe("POST /api/albums/[masterId]/reviews", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns 400 for invalid master ID", async () => {
    const response = await POST(
      new Request("http://localhost/api/albums/abc/reviews", {
        method: "POST",
        body: JSON.stringify({}),
      }),
      params("abc"),
    );
    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toEqual({ error: "Invalid Master ID" });
  });

  it("returns 401 when unauthenticated", async () => {
    mockGetCurrentUser.mockResolvedValueOnce(null);
    const response = await POST(
      new Request("http://localhost/api/albums/123/reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rating: 8 }),
      }),
      params("123"),
    );
    expect(response.status).toBe(401);
    await expect(response.json()).resolves.toEqual({ error: "Unauthorized" });
  });

  it("returns 400 for validation errors", async () => {
    mockGetCurrentUser.mockResolvedValueOnce({ id: "user_1" });
    const response = await POST(
      new Request("http://localhost/api/albums/123/reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rating: 99 }),
      }),
      params("123"),
    );
    expect(response.status).toBe(400);
    const data = await response.json();
    expect(data.error).toBe("Validation failed");
  });

  it("returns 201 for a full review when album is cached", async () => {
    mockGetCurrentUser.mockResolvedValueOnce({ id: "user_1" });
    mockAlbumFindUnique.mockResolvedValueOnce({ id: "album_1", discogsMasterId: 123 });
    const review = createdReview();
    mockReviewCreate.mockResolvedValueOnce(review);

    const response = await POST(
      new Request("http://localhost/api/albums/123/reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rating: 8, body: "Solid", isFirstListen: true }),
      }),
      params("123"),
    );

    expect(response.status).toBe(201);
    expect(mockGetDiscogsMaster).not.toHaveBeenCalled();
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
    mockAlbumFindUnique.mockResolvedValueOnce({ id: "album_1", discogsMasterId: 123 });
    const review = createdReview({ rating: null, body: null });
    mockReviewCreate.mockResolvedValueOnce(review);

    const response = await POST(
      new Request("http://localhost/api/albums/123/reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rating: null, body: null }),
      }),
      params("123"),
    );

    expect(response.status).toBe(201);
    expect(mockReviewCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          rating: null,
          body: null,
          isFirstListen: true,
        }),
      }),
    );
    const data = await response.json();
    expect(data.review.rating).toBeNull();
    expect(data.review.body).toBeNull();
  });

  it("returns 409 when the user already reviewed the album", async () => {
    mockGetCurrentUser.mockResolvedValueOnce({ id: "user_1" });
    mockAlbumFindUnique.mockResolvedValueOnce({ id: "album_1", discogsMasterId: 123 });
    mockReviewCreate.mockRejectedValueOnce(p2002());

    const response = await POST(
      new Request("http://localhost/api/albums/123/reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rating: 7 }),
      }),
      params("123"),
    );

    expect(response.status).toBe(409);
    await expect(response.json()).resolves.toEqual({
      error: "You already reviewed this album",
    });
  });

  it("fetches and caches the album when missing locally", async () => {
    mockGetCurrentUser.mockResolvedValueOnce({ id: "user_1" });
    mockAlbumFindUnique.mockResolvedValueOnce(null);
    mockGetDiscogsMaster.mockResolvedValueOnce({ id: 123, title: "Test" });
    mockEnsureAlbumCached.mockResolvedValueOnce({
      id: "album_new",
      discogsMasterId: 123,
    });
    mockReviewCreate.mockResolvedValueOnce(createdReview());

    const response = await POST(
      new Request("http://localhost/api/albums/123/reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rating: 8 }),
      }),
      params("123"),
    );

    expect(response.status).toBe(201);
    expect(mockGetDiscogsMaster).toHaveBeenCalledWith(123);
    expect(mockEnsureAlbumCached).toHaveBeenCalled();
    expect(mockReviewCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ albumId: "album_new" }),
      }),
    );
  });
});
