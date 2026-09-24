import Link from "next/link";

export default function ProfileNotFound() {
  return (
    <main className="min-h-screen px-6 pt-20">
      <h1 className="text-3xl font-arlon font-extrabold">Profile not found</h1>
      <p className="mt-2 opacity-70">
        That profile doesn’t exist or couldn’t be found in our database.
      </p>
      <p className="mt-6">
        <Link href="/search">← Back to search</Link>
      </p>
    </main>
  );
}