import { z } from "zod";
export const reviewFields = z.object({
    rating: z.number().int().min(1).max(10).nullable().optional(),
    body: z.string().trim().max(2000).nullable().optional(),
    isFirstListen: z.boolean().optional(),
});
export const reviewBodySchema = reviewFields;

export const reviewUpdateSchema = reviewBodySchema.partial().refine(
    (data) =>
        data.rating !== undefined ||
        data.body !== undefined ||
        data.isFirstListen !== undefined,
    { message: "Provide rating, body, and/or listen type" },
);