import { describe, it, expect } from "vitest";
import { reviewBodySchema, reviewUpdateSchema } from "../schemas";

describe("reviewBodySchema", () => {
  it("accepts listen-only create with null rating and body", () => {
    const result = reviewBodySchema.safeParse({
      rating: null,
      body: null,
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.rating).toBeNull();
      expect(result.data.body).toBeNull();
    }
  });

  it("accepts an empty object (all fields optional)", () => {
    const result = reviewBodySchema.safeParse({});
    expect(result.success).toBe(true);
  });

  it("accepts a full review payload", () => {
    const result = reviewBodySchema.safeParse({
      rating: 8,
      body: "Great album",
      isFirstListen: false,
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data).toEqual({
        rating: 8,
        body: "Great album",
        isFirstListen: false,
      });
    }
  });

  it("rejects rating below 1", () => {
    const result = reviewBodySchema.safeParse({ rating: 0 });
    expect(result.success).toBe(false);
  });

  it("rejects rating above 10", () => {
    const result = reviewBodySchema.safeParse({ rating: 11 });
    expect(result.success).toBe(false);
  });

  it("rejects non-integer ratings", () => {
    const result = reviewBodySchema.safeParse({ rating: 7.5 });
    expect(result.success).toBe(false);
  });

  it("trims body and enforces max length", () => {
    const ok = reviewBodySchema.safeParse({ body: "  hello  " });
    expect(ok.success).toBe(true);
    if (ok.success) expect(ok.data.body).toBe("hello");

    const tooLong = reviewBodySchema.safeParse({ body: "x".repeat(2001) });
    expect(tooLong.success).toBe(false);
  });
});

describe("reviewUpdateSchema", () => {
  it("requires at least one field", () => {
    const result = reviewUpdateSchema.safeParse({});
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0]?.message).toContain(
        "Provide rating, body, and/or listen type",
      );
    }
  });

  it("accepts partial updates with rating only", () => {
    const result = reviewUpdateSchema.safeParse({ rating: 5 });
    expect(result.success).toBe(true);
  });

  it("accepts body null to clear text", () => {
    const result = reviewUpdateSchema.safeParse({ body: null });
    expect(result.success).toBe(true);
  });

  it("accepts isFirstListen alone", () => {
    const result = reviewUpdateSchema.safeParse({ isFirstListen: true });
    expect(result.success).toBe(true);
  });

  it("rejects out-of-range rating on update", () => {
    expect(reviewUpdateSchema.safeParse({ rating: 0 }).success).toBe(false);
    expect(reviewUpdateSchema.safeParse({ rating: 11 }).success).toBe(false);
  });
});
