import { z } from "zod";
export const reviewFields = z.object({
    rating: z.number().int().min(1).max(10).nullable().optional(),
    body: z.string().trim().max(2000).nullable().optional(),
});
export const reviewBodySchema = reviewFields;

export const reviewUpdateSchema = reviewBodySchema.partial().refine(
    (data) => data.rating !== undefined || data.body !== undefined,
    { message: "Provide rating and/or body" },
);