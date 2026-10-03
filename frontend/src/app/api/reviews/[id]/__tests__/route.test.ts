import { describe, it, expect, vi, beforeEach } from "vitest";
import { PATCH, DELETE } from "../route";

const mockGetCurrentUser = vi.fn();
const mockReviewFindUnique = vi.fn();
const mockReviewUpdate = vi.fn();
const mockReviewDelete = vi.fn();

vi.mock("@/features/auth/getCurrentUser", () => ({
  getCurrentUser: (...args: unknown[]) => mockGetCurrentUser(...args),
}));

vi.mock("@/shared/lib/db", () => ({
  prisma: {
    review: {
      findUnique: (...args: unknown[]) => mockReviewFindUnique(...args),
      update: (...args: unknown[]) => mockReviewUpdate(...args),
      delete: (...args: unknown[]) => mockReviewDelete(...args),
    },
  },
}));

function params(id: string) {
  return { params: Promise.resolve({ id }) };
}

function reviewRow(
  overrides: Partial<{
    id: string;
    userId: string;
    rating: number | null;
    body: string | null;
    isFirstListen: boolean;
  }> = {},
) {
  return {
    id: "review_1",
    userId: "user_1",
    albumId: "album_1",
    rating: 7,
    body: "ok",
    isFirstListen: true,
    createdAt: new Date("2026-01-01T00:00:00.000Z"),
    updatedAt: new Date("2026-01-01T00:00:00.000Z"),
    ...overrides,
  };
}

function serializedReviewInclude(
  overrides: Partial<{
    id: string;
    rating: number | null;
    body: string | null;
    isFirstListen: boolean;
  }> = {},
) {
  const now = new Date("2026-01-02T00:00:00.000Z");
  return {
    id: "review_1",
    rating: 9,
    body: "updated",
    isFirstListen: false,
    createdAt: now,
    updatedAt: now,
    user: { id: "user_1", username: "josue", image: null },
    ...overrides,
  };
}

describe("PATCH /api/reviews/[id]", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns 401 when unauthenticated", async () => {
    mockGetCurrentUser.mockResolvedValueOnce(null);
    const response = await PATCH(
      new Request("http://localhost/api/reviews/review_1", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rating: 9 }),
      }),
      params("review_1"),
    );
    expect(response.status).toBe(401);
    expect(mockReviewFindUnique).not.toHaveBeenCalled();
  });

  it("returns 404 when the review does not exist", async () => {
    mockGetCurrentUser.mockResolvedValueOnce({ id: "user_1" });
    mockReviewFindUnique.mockResolvedValueOnce(null);

    const response = await PATCH(
      new Request("http://localhost/api/reviews/missing", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rating: 9 }),
      }),
      params("missing"),
    );

    expect(response.status).toBe(404);
    await expect(response.json()).resolves.toEqual({ error: "Not found" });
  });

  it("returns 403 when the caller is not the owner", async () => {
    mockGetCurrentUser.mockResolvedValueOnce({ id: "user_1" });
    mockReviewFindUnique.mockResolvedValueOnce(reviewRow({ userId: "other_user" }));

    const response = await PATCH(
      new Request("http://localhost/api/reviews/review_1", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rating: 9 }),
      }),
      params("review_1"),
    );

    expect(response.status).toBe(403);
    await expect(response.json()).resolves.toEqual({ error: "Forbidden" });
    expect(mockReviewUpdate).not.toHaveBeenCalled();
  });

  it("returns 400 when no update fields are provided", async () => {
    mockGetCurrentUser.mockResolvedValueOnce({ id: "user_1" });
    mockReviewFindUnique.mockResolvedValueOnce(reviewRow());

    const response = await PATCH(
      new Request("http://localhost/api/reviews/review_1", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      }),
      params("review_1"),
    );

    expect(response.status).toBe(400);
    const data = await response.json();
    expect(data.error).toBe("Validation failed");
  });

  it("updates and returns the review for the owner", async () => {
    mockGetCurrentUser.mockResolvedValueOnce({ id: "user_1" });
    mockReviewFindUnique.mockResolvedValueOnce(reviewRow());
    const updated = serializedReviewInclude();
    mockReviewUpdate.mockResolvedValueOnce(updated);

    const response = await PATCH(
      new Request("http://localhost/api/reviews/review_1", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rating: 9, body: "updated", isFirstListen: false }),
      }),
      params("review_1"),
    );

    expect(response.status).toBe(200);
    expect(mockReviewUpdate).toHaveBeenCalledWith({
      where: { id: "review_1" },
      data: { rating: 9, body: "updated", isFirstListen: false },
      include: {
        user: { select: { id: true, username: true, image: true } },
      },
    });
    const data = await response.json();
    expect(data.review.rating).toBe(9);
    expect(data.review.body).toBe("updated");
  });
});

describe("DELETE /api/reviews/[id]", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns 401 when unauthenticated", async () => {
    mockGetCurrentUser.mockResolvedValueOnce(null);
    const response = await DELETE(
      new Request("http://localhost/api/reviews/review_1", { method: "DELETE" }),
      params("review_1"),
    );
    expect(response.status).toBe(401);
  });

  it("returns 404 when the review does not exist", async () => {
    mockGetCurrentUser.mockResolvedValueOnce({ id: "user_1" });
    mockReviewFindUnique.mockResolvedValueOnce(null);

    const response = await DELETE(
      new Request("http://localhost/api/reviews/missing", { method: "DELETE" }),
      params("missing"),
    );

    expect(response.status).toBe(404);
  });

  it("returns 403 when the caller is not the owner", async () => {
    mockGetCurrentUser.mockResolvedValueOnce({ id: "user_1" });
    mockReviewFindUnique.mockResolvedValueOnce(reviewRow({ userId: "other_user" }));

    const response = await DELETE(
      new Request("http://localhost/api/reviews/review_1", { method: "DELETE" }),
      params("review_1"),
    );

    expect(response.status).toBe(403);
    expect(mockReviewDelete).not.toHaveBeenCalled();
  });

  it("deletes and returns 204 for the owner", async () => {
    mockGetCurrentUser.mockResolvedValueOnce({ id: "user_1" });
    mockReviewFindUnique.mockResolvedValueOnce(reviewRow());
    mockReviewDelete.mockResolvedValueOnce({});

    const response = await DELETE(
      new Request("http://localhost/api/reviews/review_1", { method: "DELETE" }),
      params("review_1"),
    );

    expect(response.status).toBe(204);
    expect(mockReviewDelete).toHaveBeenCalledWith({ where: { id: "review_1" } });
    expect(await response.text()).toBe("");
  });
});
