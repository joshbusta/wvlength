import { getCurrentUser } from "@/features/auth/getCurrentUser";
import { NextResponse } from "next/server";
import { prisma } from "@/shared/lib/db";
import { profileUpdateSchema } from "@/features/profile/schemas";
import { isUniqueConstraintError } from "@/shared/lib/prismaErrors";

function serializeMeUser(user : {
  id: string,
  email: string | null;
  name: string | null;
  image: string | null;
  username: string | null;
  bio: string | null;
  createdAt: Date;
}) {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    image: user.image,
    username: user.username,
    bio: user.bio,
    createdAt: user.createdAt,
  };
}

export async function GET() {
  const user = await getCurrentUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  return NextResponse.json({ user: serializeMeUser(user) });
}

export async function PATCH(req: Request) {
  const user = await getCurrentUser();

  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  let json: unknown;

  try {
      json = await req.json();
  } catch {
      return NextResponse.json({ error: "Invalid JSON"}, { status: 400 });
  }

  const parsed = profileUpdateSchema.safeParse(json);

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

  const data: {username?: string; bio?: string | null } = {};

  // CHECK that username & bio are valid
  if (parsed.data.username !== undefined) {
    data.username = parsed.data.username;
  }
  if (parsed.data.bio !== undefined) {
    data.bio = parsed.data.bio;
  }

  // RETURN updated data
  try {
    const updated = await prisma.user.update({
      where: { id: user.id },
      data,
    })
    return NextResponse.json({user: serializeMeUser(updated) });
  }

  // Otherwise, CATCH update error
  catch (err) {
    if (isUniqueConstraintError(err)) {
      return NextResponse.json(
        { error: "Username taken" },
        { status: 409 },
      );
    }
    throw err;
  }
}