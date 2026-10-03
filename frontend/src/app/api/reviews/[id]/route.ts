import { NextResponse } from "next/server";
import { prisma } from "@/shared/lib/db";
import { getCurrentUser } from "@/features/auth/getCurrentUser";
import { reviewUpdateSchema } from "@/features/reviews/schemas";
import { serializeReview } from "@/features/reviews/serialize";

type Params = { params: Promise<{ id: string }> };

async function getOwnedReview(id: string) {
    const user = await getCurrentUser();

    if (!user) {
        return { error: NextResponse.json({ error: "Unauthorized" }, { status: 401}) };
    }

    const review = await prisma.review.findUnique({ where: { id} });

    if (!review) {
        return { error: NextResponse.json({ error: "Not found" }, { status: 404 }) };
    }

    if (review.userId !== user.id) {
        return { error: NextResponse.json({ error: "Forbidden"}, { status: 403 }) };
    }

    return { user, review };
}

export async function PATCH(req: Request, { params }: Params) {
    const { id } = await params;

    const owned = await getOwnedReview(id)

    if ('error' in owned) return owned.error;

    let json: unknown;

    try {
        json = await req.json();
    } catch {
        return NextResponse.json({ error: "Invalid JSON"}, { status: 400 });
    }

    const parsed = reviewUpdateSchema.safeParse(json);

    if (!parsed.success) {
        return NextResponse.json(
            { 
                error: "Validation failed",
                details: parsed.error.issues.map((issue) => ({
                field: issue.path.join("."),
                message: issue.message,
                })), 
            },
            { status: 400 },
        );
    }

    const updated = await prisma.review.update({
        where: { id },
        data: {
            ...(parsed.data.rating !== undefined ? { rating: parsed.data.rating } : {}),
            ...(parsed.data.body !== undefined ? { body: parsed.data.body } : {}),
            ...(parsed.data.isFirstListen !== undefined
                ? { isFirstListen: parsed.data.isFirstListen }
                : {}),
        },
        include: {
            user: { select: { id: true, username: true, image: true } },
        },
    });

    return NextResponse.json({ review: serializeReview(updated) });
}

export async function DELETE(_req: Request, { params }: Params) {
    const { id  } = await params;

    const result = await getOwnedReview(id);
    if ("error" in result) return result.error;

    await prisma.review.delete({ where: { id } });

    return new NextResponse(null, { status: 204 });

}