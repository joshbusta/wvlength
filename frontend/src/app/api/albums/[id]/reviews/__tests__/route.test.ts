import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("server-only", () => ({}));

import { POST } from "../route";

const ALBUM_ID = "album_1";

const mockGetCurrentUser = vi.fn();
const mockReviewCreate = vi.fn();
const mockAlbumFindUnique = vi.fn();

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

function params(id: string) {
  return { params: Promise.resolve({ id }) };
}

function post(body: unknown, id = ALBUM_ID) {
  return POST(
    new Request(`http://localhost/api/albums/${id}/reviews`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }),
    params(id),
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

describe("POST /api/albums/[id]/reviews", () => {
  beforeEach(() => {
    vi.clearAllMocks();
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
    expect(mockAlbumFindUnique).not.toHaveBeenCalled();
  });

  it("returns 201 for a full review on the album's row", async () => {
    mockGetCurrentUser.mockResolvedValueOnce({ id: "user_1" });
    mockAlbumFindUnique.mockResolvedValueOnce({ id: ALBUM_ID });
    mockReviewCreate.mockResolvedValueOnce(createdReview());

    const response = await post({ rating: 8, body: "Solid", isFirstListen: true });

    expect(response.status).toBe(201);
    expect(mockAlbumFindUnique).toHaveBeenCalledWith(expect.objectContaining({ where: { id: ALBUM_ID } }));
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
    mockAlbumFindUnique.mockResolvedValueOnce({ id: ALBUM_ID });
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
    mockAlbumFindUnique.mockResolvedValueOnce({ id: ALBUM_ID });
    mockReviewCreate.mockRejectedValueOnce(p2002());

    const response = await post({ rating: 7 });

    expect(response.status).toBe(409);
    await expect(response.json()).resolves.toEqual({ error: "You already reviewed this album" });
  });

  it("returns 404 for an album id with no row, without creating a review", async () => {
    mockGetCurrentUser.mockResolvedValueOnce({ id: "user_1" });
    mockAlbumFindUnique.mockResolvedValueOnce(null);

    const response = await post({ rating: 8 }, "missing");

    expect(response.status).toBe(404);
    await expect(response.json()).resolves.toEqual({ error: "Album not found" });
    expect(mockReviewCreate).not.toHaveBeenCalled();
  });
});
