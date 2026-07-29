import { auth } from "@/auth";
import { prisma } from "@/shared/lib/db";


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
        user = await prisma.user.update({
            where: {id: user.id},
            data: {
                username: placeholderUsername(user.email),
            },
        });
    }

    return user;
}