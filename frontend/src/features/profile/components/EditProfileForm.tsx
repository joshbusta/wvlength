"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { profileUpdateSchema, RESERVED_USERNAMES } from "../schemas";

type Props = {
    username: string;
    bio: string | null;
};

export function EditProfileForm({
    username: initialUsername,
    bio: initialBio
}: Props) {
    const router = useRouter();
    const [username, setUsername] = useState(initialUsername);
    const [bio, setBio] = useState(initialBio ?? "");
    const [pending, setPending] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [editing, setEditing] = useState(false);

    useEffect(() => {
        setUsername(initialUsername);
        setBio(bio ?? "");
    }, [initialUsername, bio]);

    function cancel() {
        setUsername(initialUsername);
        setBio(initialBio ?? "");
        setError(null);
        setEditing(false);
    }

    async function onSubmit(e: React.FormEvent) {
        e.preventDefault();
        setError(null);

        const parsed = profileUpdateSchema.safeParse({
            username,
            bio: bio.trimEnd() === "" ? null : bio,
        });

        if (!parsed.success) {
            setError(parsed.error.issues[0]?.message ?? "Invalid profile");
            return;
        }

        setPending(true);

        try {
            const res = await fetch ("/api/me", {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(parsed.data),
            });

            if (res.status === 401) {
                setError("Session expired. Log in again.");
                return;
            }

            if (res.status === 409) {
                setError("Username taken");
                return;
            }


            if (!res.ok) {
                const data = 
                await (res.json().catch(() => null)) as {
                    error?: string;
                    details?: { message: string }[];
                } | null;
                setError(
                    data?.details?.[0]?.message ?? data?.error ?? "Something went wrong."
                );
                return;
            }

            const data = (await res.json()) as { user: { username: string } };
            const next = data.user.username;

            setEditing(false);

            if (next !== initialUsername) {
                router.push(`/profile/${next}`);
            } else {
                router.refresh();
            }
        }   finally {
            setPending(false);
        }
    }

    if (!editing) {
        return (
            <button
                type="button"
                onClick={() => setEditing(true)}
                className="mt-2 text-sm opacity-50 hover:opacity-80"
            >
                Edit Profile
            </button>
        );
    }

    return (
        <form onSubmit={onSubmit} className="mt-4 max-w-xl space-y-3">
            <div>
                <label htmlFor="username" className="block text-sm opacity-70">
                    Username
                </label>
                <div className="mt-1 flex items-center gap-1">
                    <span className="opacity-50">@</span>
                    <input
                        id="username"
                        value={username}
                        onChange={(e) => setUsername(e.target.value.toLowerCase())}
                        disabled={pending}
                        maxLength={20}
                        autoComplete="username"
                        className="w-full"
                    />
                </div>
            </div>

            <div>
                <label htmlFor="bio" className="block text-sm opacity-70">
                    Bio
                </label>
                <textarea
                    id="bio"
                    value={bio}
                    onChange={(e) => setBio(e.target.value.toLowerCase())}
                    disabled={pending}
                    rows={3}
                    maxLength={500}
                    className="mt-1 w-full"
                    placeholder="A short bio"
                />
            </div>

            {error ? <p className="text-sm text-red-400">{error}</p> : null}

            <div className="flex items-center gap-3">
                <button type="submit" disabled={pending}>
                    {pending ? "Saving..." : "Save changes"}
                </button>
                <button
                    type="button"
                    onClick={cancel}
                    disabled={pending}
                    className="opacity-70"
                >
                    Cancel
                </button>
            </div>
        </form>
    );
}
