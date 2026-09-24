import { auth } from "@/auth";
import { prisma } from "@/shared/lib/db";
import { RESERVED_USERNAMES } from "../profile/schemas";
import { isUniqueConstraintError } from "@/shared/lib/prismaErrors";


export function baseUsernameFromEmail(email: string | null | undefined): string {
    const local = email?.split("@")[0]?.toLowerCase().replace(/[^a-z0-9_]/g, "") ?? "";

    let base = local.slice(0,20);

    if (base.length < 3) {
        base = "user"
    }

    if (RESERVED_USERNAMES.has(base)) {
        base = `u_${base}`.slice(0, 20);
    }
    return base;
}

async function assignUsername(userId: string, email: string | null | undefined) {
    const base = baseUsernameFromEmail(email);

    for (let attempt = 0; attempt < 20; attempt ++ ) {
        const suffix = attempt === 0 ? "" : String (attempt + 1);
        const username = `${base.slice(0, 20 - suffix.length)}${suffix}`;

        try {
            return await prisma.user.update({
                where: { id: userId },
                data: { username },
            });
        } catch (err) {
            if (isUniqueConstraintError(err)) continue;
            throw err;
        }
    }

    const fallback = `user_${userId.slice(-8)}`;
    return prisma.user.update({
        where: { id: userId },
        data: { username: fallback },
    });
    
}


function placeholderUsername(email: string | null | undefined) {
    const local = email?.split("@")[0]?.toLowerCase().replace(/[^a-z0-9]/g, "") ?? "user";

    return `${local.slice(0, 20)}`;
}

export async function getCurrentUser() {
    const session = await auth();
    if (!session?.user?.id) return null;


    let user = await prisma.user.findUnique({
        where: {id: session.user.id},
    });

    if (!user) return null;

    if (!user.username) {
        user = await assignUsername(user.id, user.email);
    }

    return user;
}