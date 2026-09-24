import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/shared/lib/db";
import { getCurrentUser } from "@/features/auth/getCurrentUser";
import { serializeProfileReview } from "@/features/profile/serialize";
import { ProfileReviewList } from "@/features/profile/components/ProfileReviewList";
import { EditProfileForm } from "@/features/profile/components/EditProfileForm";

type Props = {
    params: Promise<{ username: string }>;
};

export default async function PublicProfilePage({ params }: Props) {
    const { username: raw } = await params;
    const username = raw.trim()
    const profileUser = await prisma.user.findFirst({
        where: {
            username: { equals: username, mode: "insensitive" },
        },
        select: {
            id: true,
            username: true,
            bio: true,
            image: true,
            name: true,
        },
    });
    if (!profileUser?.username) {
        notFound();
    }
    const viewer = await getCurrentUser();
    const isOwner = viewer?.id === profileUser.id;

    const reviews = await prisma.review.findMany({
        where: { userId: profileUser.id },
        orderBy: { createdAt: "desc" },
        include: {
            album: {
                select: {
                    discogsMasterId: true,
                    title: true,
                    artist: true,
                    artworkUrl: true,
                },
            },
        },
    });

    const serialized = reviews.map(serializeProfileReview)

    return (
        <main className="min-h-screen px-6 pt-20 pb-16">
            <header className="flex items-start gap-4">
                <div
                className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-netural-700 text-xl font-semibold uppercase"
                >
                    {profileUser.username.slice(0, 1)}
                </div>
                <div className="min-2-0">
                    <h1 className="text-3xl font-arlon font-extrabold">
                        @{profileUser.username}
                    </h1>
                    {profileUser.name ? (
                        <p className="mt-1 opacity-70">{profileUser.name}</p>
                    ): null}
                    <p className="mt-3 max-w-xl opacity-90">
                        {profileUser.bio ?? "No bio yet."}
                    </p>
                    {isOwner ? (
                        <EditProfileForm
                            username={profileUser.username}
                            bio={profileUser.bio}
                        />
                    ) : null}
                </div>
            </header>
            <section className="mt-10">
                <h2 className="text-xl font-semibold">Reviews</h2>
                <ProfileReviewList reviews = {serialized} />
            </section>

        </main>
    )
}