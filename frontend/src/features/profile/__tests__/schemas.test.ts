import { describe, it, expect } from "vitest";
import { profileUpdateSchema, RESERVED_USERNAMES } from "../schemas";

describe("profileUpdateSchema", () => {
  it("requires at least username or bio", () => {
    const result = profileUpdateSchema.safeParse({});
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0]?.message).toContain(
        "Provide username and/or bio",
      );
    }
  });

  it("accepts a valid username and lowercases it", () => {
    const result = profileUpdateSchema.safeParse({ username: "Josue_Dev" });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.username).toBe("josue_dev");
    }
  });

  it("rejects usernames shorter than 3 characters", () => {
    const result = profileUpdateSchema.safeParse({ username: "ab" });
    expect(result.success).toBe(false);
  });

  it("rejects usernames longer than 20 characters", () => {
    const result = profileUpdateSchema.safeParse({
      username: "a".repeat(21),
    });
    expect(result.success).toBe(false);
  });

  it("rejects usernames with invalid characters", () => {
    expect(profileUpdateSchema.safeParse({ username: "josue-dev" }).success).toBe(
      false,
    );
    expect(profileUpdateSchema.safeParse({ username: "josue.dev" }).success).toBe(
      false,
    );
    expect(profileUpdateSchema.safeParse({ username: "Josue!" }).success).toBe(
      false,
    );
  });

  it("rejects reserved usernames", () => {
    for (const reserved of RESERVED_USERNAMES) {
      const result = profileUpdateSchema.safeParse({ username: reserved });
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues.some((i) => i.message.includes("reserved"))).toBe(
          true,
        );
      }
    }
  });

  it("transforms empty bio to null", () => {
    const result = profileUpdateSchema.safeParse({ bio: "" });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.bio).toBeNull();
    }
  });

  it("trims bio and accepts null", () => {
    const trimmed = profileUpdateSchema.safeParse({ bio: "  hello  " });
    expect(trimmed.success).toBe(true);
    if (trimmed.success) expect(trimmed.data.bio).toBe("hello");

    const cleared = profileUpdateSchema.safeParse({ bio: null });
    expect(cleared.success).toBe(true);
    if (cleared.success) expect(cleared.data.bio).toBeNull();
  });

  it("rejects bio over 500 characters", () => {
    const result = profileUpdateSchema.safeParse({ bio: "x".repeat(501) });
    expect(result.success).toBe(false);
  });
});
