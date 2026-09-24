import { z } from "zod";

export const RESERVED_USERNAMES = new Set([
    "me",
    "api",
    "search",
    "album",
    "profile",
    "login",
    "admin",
    "dev",
]);

const usernameSchema = z
    .string()
    .trim()
    .toLowerCase()
    .min(3, "Username must be at least 3 characters")
    .max(20, "Username must be at most 20 characters")
    .regex(/^[a-z0-9_]+$/, "Use letters, numbers, and underscores only")
    .refine((value) => !RESERVED_USERNAMES.has(value), {
        message: "That username is reserved",
    });

const bioSchema = z
    .string()
    .trim()
    .max(500, "Bio must be at most 500 characters")
    .nullable()
    .optional()
    .transform((value) => (value === "" ? null : value));

export const profileFields = z.object({
    username: usernameSchema,
    bio: bioSchema,
});

export const profileUpdateSchema = profileFields.partial().refine(
    (data) => data.username !== undefined || data.bio !== undefined,
    { message: "Provide username and/or bio" },
);
