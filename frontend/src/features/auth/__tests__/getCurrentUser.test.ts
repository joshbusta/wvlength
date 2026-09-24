import { describe, it, expect, vi, beforeEach } from "vitest";
import { baseUsernameFromEmail, getCurrentUser } from "../getCurrentUser";

const mockAuth = vi.fn();
const mockFindUnique = vi.fn();
const mockUpdate = vi.fn();

vi.mock("@/auth", () => ({
  auth: () => mockAuth(),
}));

vi.mock("@/shared/lib/db", () => ({
  prisma: {
    user: {
      findUnique: (...args: unknown[]) => mockFindUnique(...args),
      update: (...args: unknown[]) => mockUpdate(...args),
    },
  },
}));

function p2002() {
  return Object.assign(new Error("Unique constraint failed"), { code: "P2002" });
}

function dbUser(overrides: Partial<{
  id: string;
  email: string | null;
  username: string | null;
  name: string | null;
  bio: string | null;
  image: string | null;
}> = {}) {
  return {
    id: "user_1",
    email: "josue@gmail.com",
    username: null,
    name: "Josue",
    bio: null,
    image: null,
    emailVerified: null,
    createdAt: new Date("2026-01-01"),
    updatedAt: new Date("2026-01-01"),
    ...overrides,
  };
}

describe("baseUsernameFromEmail", () => {
  it("uses the sanitized email local-part", () => {
    expect(baseUsernameFromEmail("Josue.Dev+tag@gmail.com")).toBe("josuedevtag");
  });

  it("falls back to user when local-part is too short", () => {
    expect(baseUsernameFromEmail("a@gmail.com")).toBe("user");
    expect(baseUsernameFromEmail("++@gmail.com")).toBe("user");
    expect(baseUsernameFromEmail(null)).toBe("user");
  });

  it("prefixes reserved names", () => {
    expect(baseUsernameFromEmail("admin@gmail.com")).toBe("u_admin");
    expect(baseUsernameFromEmail("profile@gmail.com")).toBe("u_profile");
  });

  it("truncates to 20 characters", () => {
    expect(baseUsernameFromEmail("averylongemailprefixname@gmail.com").length).toBeLessThanOrEqual(20);
  });
});

describe("getCurrentUser", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns null when there is no session", async () => {
    mockAuth.mockResolvedValueOnce(null);
    await expect(getCurrentUser()).resolves.toBeNull();
    expect(mockFindUnique).not.toHaveBeenCalled();
  });

  it("returns null when the session user is missing from the db", async () => {
    mockAuth.mockResolvedValueOnce({ user: { id: "missing" } });
    mockFindUnique.mockResolvedValueOnce(null);

    await expect(getCurrentUser()).resolves.toBeNull();
  });

  it("returns the user unchanged when username already exists", async () => {
    const existing = dbUser({ username: "josue" });
    mockAuth.mockResolvedValueOnce({ user: { id: existing.id } });
    mockFindUnique.mockResolvedValueOnce(existing);

    await expect(getCurrentUser()).resolves.toEqual(existing);
    expect(mockUpdate).not.toHaveBeenCalled();
  });

  it("assigns a username from email on first login", async () => {
    const user = dbUser({ username: null, email: "josue@gmail.com" });
    const assigned = { ...user, username: "josue" };

    mockAuth.mockResolvedValueOnce({ user: { id: user.id } });
    mockFindUnique.mockResolvedValueOnce(user);
    mockUpdate.mockResolvedValueOnce(assigned);

    await expect(getCurrentUser()).resolves.toEqual(assigned);
    expect(mockUpdate).toHaveBeenCalledWith({
      where: { id: user.id },
      data: { username: "josue" },
    });
  });

  it("assigns user for short email local-parts", async () => {
    const user = dbUser({ email: "a@gmail.com", username: null });
    const assigned = { ...user, username: "user" };

    mockAuth.mockResolvedValueOnce({ user: { id: user.id } });
    mockFindUnique.mockResolvedValueOnce(user);
    mockUpdate.mockResolvedValueOnce(assigned);

    await getCurrentUser();
    expect(mockUpdate).toHaveBeenCalledWith({
      where: { id: user.id },
      data: { username: "user" },
    });
  });

  it("assigns u_admin for reserved email local-parts", async () => {
    const user = dbUser({ email: "admin@gmail.com", username: null });
    const assigned = { ...user, username: "u_admin" };

    mockAuth.mockResolvedValueOnce({ user: { id: user.id } });
    mockFindUnique.mockResolvedValueOnce(user);
    mockUpdate.mockResolvedValueOnce(assigned);

    await getCurrentUser();
    expect(mockUpdate).toHaveBeenCalledWith({
      where: { id: user.id },
      data: { username: "u_admin" },
    });
  });

  it("retries with a numeric suffix on P2002 collision", async () => {
    const user = dbUser({ email: "josue@gmail.com", username: null });
    const assigned = { ...user, username: "josue2" };

    mockAuth.mockResolvedValueOnce({ user: { id: user.id } });
    mockFindUnique.mockResolvedValueOnce(user);
    mockUpdate
      .mockRejectedValueOnce(p2002())
      .mockResolvedValueOnce(assigned);

    await expect(getCurrentUser()).resolves.toEqual(assigned);
    expect(mockUpdate).toHaveBeenNthCalledWith(1, {
      where: { id: user.id },
      data: { username: "josue" },
    });
    expect(mockUpdate).toHaveBeenNthCalledWith(2, {
      where: { id: user.id },
      data: { username: "josue2" },
    });
  });

  it("rethrows non-unique errors during assignment", async () => {
    const user = dbUser({ username: null });
    mockAuth.mockResolvedValueOnce({ user: { id: user.id } });
    mockFindUnique.mockResolvedValueOnce(user);
    mockUpdate.mockRejectedValueOnce(new Error("db down"));

    await expect(getCurrentUser()).rejects.toThrow("db down");
  });

  it("falls back to user_<id> after exhausting retries", async () => {
    const user = dbUser({ id: "cuid_abcdefgh", username: null, email: "josue@gmail.com" });
    const assigned = { ...user, username: "user_abcdefgh" };

    mockAuth.mockResolvedValueOnce({ user: { id: user.id } });
    mockFindUnique.mockResolvedValueOnce(user);

    // 20 loop attempts all collide, then fallback succeeds
    for (let i = 0; i < 20; i++) {
      mockUpdate.mockRejectedValueOnce(p2002());
    }
    mockUpdate.mockResolvedValueOnce(assigned);

    await expect(getCurrentUser()).resolves.toEqual(assigned);
    expect(mockUpdate).toHaveBeenLastCalledWith({
      where: { id: user.id },
      data: { username: "user_abcdefgh" },
    });
    expect(mockUpdate).toHaveBeenCalledTimes(21);
  });
});