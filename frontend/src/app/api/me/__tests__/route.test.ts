import { describe, it, expect, vi, beforeEach } from "vitest";
import { GET, PATCH } from "../route";

const mockGetCurrentUser = vi.fn();
const mockUserUpdate = vi.fn();

vi.mock("@/features/auth/getCurrentUser", () => ({
  getCurrentUser: (...args: unknown[]) => mockGetCurrentUser(...args),
}));

vi.mock("@/shared/lib/db", () => ({
  prisma: {
    user: {
      update: (...args: unknown[]) => mockUserUpdate(...args),
    },
  },
}));

function dbUser(
  overrides: Partial<{
    id: string;
    email: string | null;
    name: string | null;
    image: string | null;
    username: string | null;
    bio: string | null;
    createdAt: Date;
  }> = {},
) {
  return {
    id: "user_1",
    email: "josue@gmail.com",
    name: "Josue",
    image: null,
    username: "josue",
    bio: null,
    createdAt: new Date("2026-01-01T00:00:00.000Z"),
    ...overrides,
  };
}

function p2002() {
  return Object.assign(new Error("Unique constraint failed"), { code: "P2002" });
}

describe("GET /api/me", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns 401 when unauthenticated", async () => {
    mockGetCurrentUser.mockResolvedValueOnce(null);
    const response = await GET();
    expect(response.status).toBe(401);
    await expect(response.json()).resolves.toEqual({ error: "Unauthorized" });
  });

  it("returns 200 with the current user", async () => {
    const user = dbUser();
    mockGetCurrentUser.mockResolvedValueOnce(user);

    const response = await GET();
    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        image: user.image,
        username: user.username,
        bio: user.bio,
        createdAt: user.createdAt.toISOString(),
      },
    });
  });
});

describe("PATCH /api/me", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns 401 when unauthenticated", async () => {
    mockGetCurrentUser.mockResolvedValueOnce(null);
    const response = await PATCH(
      new Request("http://localhost/api/me", {
        method: "PATCH",
        body: JSON.stringify({ username: "newname" }),
      }),
    );
    expect(response.status).toBe(401);
  });

  it("returns 400 for invalid JSON", async () => {
    mockGetCurrentUser.mockResolvedValueOnce(dbUser());
    const response = await PATCH(
      new Request("http://localhost/api/me", {
        method: "PATCH",
        body: "not-json",
        headers: { "Content-Type": "application/json" },
      }),
    );
    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toEqual({ error: "Invalid JSON" });
  });

  it("returns 400 for validation errors", async () => {
    mockGetCurrentUser.mockResolvedValueOnce(dbUser());
    const response = await PATCH(
      new Request("http://localhost/api/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: "ab" }),
      }),
    );
    expect(response.status).toBe(400);
    const data = await response.json();
    expect(data.error).toBe("Validation failed");
    expect(data.details).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ field: "username" }),
      ]),
    );
  });

  it("returns 409 when username is taken (P2002)", async () => {
    mockGetCurrentUser.mockResolvedValueOnce(dbUser());
    mockUserUpdate.mockRejectedValueOnce(p2002());

    const response = await PATCH(
      new Request("http://localhost/api/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: "taken" }),
      }),
    );

    expect(response.status).toBe(409);
    await expect(response.json()).resolves.toEqual({ error: "Username taken" });
  });

  it("returns 200 with the updated user", async () => {
    const user = dbUser();
    const updated = dbUser({ username: "newname", bio: "hello" });
    mockGetCurrentUser.mockResolvedValueOnce(user);
    mockUserUpdate.mockResolvedValueOnce(updated);

    const response = await PATCH(
      new Request("http://localhost/api/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: "NewName", bio: "hello" }),
      }),
    );

    expect(response.status).toBe(200);
    expect(mockUserUpdate).toHaveBeenCalledWith({
      where: { id: user.id },
      data: { username: "newname", bio: "hello" },
    });
    await expect(response.json()).resolves.toEqual({
      user: {
        id: updated.id,
        email: updated.email,
        name: updated.name,
        image: updated.image,
        username: updated.username,
        bio: updated.bio,
        createdAt: updated.createdAt.toISOString(),
      },
    });
  });
});
