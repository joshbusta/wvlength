import { auth, signIn, signOut } from "@/auth";
import { MeProbe } from "./MeProbe";

export default async function DevSessionPage() {
  const session = await auth();

  return (
    <main>
      {session?.user ? (
        <>
          <p>Signed in as {session.user.email}</p>
          <MeProbe />
          <form
            action={async () => {
              "use server";
              await signOut({ redirectTo: "/dev/session" });
            }}
          >
            <button type="submit">Sign out</button>
          </form>
        </>
      ) : (
        <form
          action={async () => {
            "use server";
            await signIn("google", { redirectTo: "/dev/session" });
          }}
        >
          <button type="submit">Sign in with Google</button>
        </form>
      )}
    </main>
  );
}