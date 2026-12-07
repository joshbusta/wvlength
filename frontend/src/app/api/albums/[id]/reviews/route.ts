    import { NextResponse } from "next/server";
import { prisma } from "@/shared/lib/db";
import { getCurrentUser } from "@/features/auth/getCurrentUser";
import { reviewBodySchema } from "@/features/reviews/schemas";
import { serializeReview } from "@/features/reviews/serialize";

type Params = { params: Promise<{ id: string }> };

function isUniqueConstraintError(err: unknown): boolean {
    return (
        typeof err === "object" && err !== null && "code" in err && (err as { code: string }).code === "P2002"
    );
}


export async function POST(req: Request, { params }: Params) {
    const { id } = await params;

    const user = await getCurrentUser();
    if (!user) {
        return NextResponse.json({error: "Unauthorized"}, {status: 401});
    }

    let json: unknown;
    try {
        json = await req.json()
    } catch {
        return NextResponse.json({error: "Invalid JSON"}, {status: 400});
    }

    const parsed = reviewBodySchema.safeParse(json);

    if (!parsed.success) {
        return NextResponse.json({
            error: "Validation failed",
            details: parsed.error.issues.map((issue) => ({
                field: issue.path.join("."),
                message: issue.message,
            })),
        },
        { status: 400},
        );
    }

    // The album page created this row before anyone could open the review form.
    const album = await prisma.album.findUnique({ where: { id }, select: { id: true } });
    if (!album) {
        return NextResponse.json({ error: "Album not found"}, { status: 404});
    }
    try {
        const review = await prisma.review.create({
            data: {
                userId: user.id,
                albumId: album.id,
                rating: parsed.data.rating,
                body: parsed.data.body,
                isFirstListen: parsed.data.isFirstListen ?? true,
            },
            include: {
                user: { select: { id: true, username: true, image: true } },
            },
            });

        return NextResponse.json(
            { review: serializeReview(review) },
            { status: 201 },
        );
        } catch (err) {
        if (isUniqueConstraintError(err)) {
        return NextResponse.json(
            { error: "You already reviewed this album" },
            { status: 409 },
        );
        }
        throw err;
        }
}
