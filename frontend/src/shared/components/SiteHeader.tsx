import Link from "next/link";
import { auth, signIn, signOut } from "@/auth";

export async function SiteHeader() {
  const session = await auth();
  const username = session?.user?.username;

  return (
    <header className="fixed top-0 inset-x-0 z-50 flex items-center justify-between gap-3 px-4 py-3">
      <Link href="/" className="shrink-0">wvlength</Link>

      <nav className="flex items-center gap-3 text-sm sm:gap-4">
        <Link href="/search">Search</Link>

        {session?.user ? (
          <>
            <Link href="/profile" className="max-w-[8rem] truncate hover:underline">
            {username ? `${username}` : "Profile"}
            </Link>
            <form
              action={async () => {
                "use server";
                await signOut({ redirectTo: "/" });
              }}
            >
              <button type="submit">Log out</button>
            </form>
          </>
        ) : (
          <form
            action={async () => {
              "use server";
              await signIn("google", { redirectTo: "/profile" });
            }}
          >
            <button type="submit">Log in</button>
          </form>
        )}
      </nav>
    </header>
  );
}