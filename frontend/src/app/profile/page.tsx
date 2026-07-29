import { redirect } from "next/navigation";
import { getCurrentUser } from "@/features/auth/getCurrentUser";

export default async function ProfilePage() {
  const user = await getCurrentUser();

  if (!user) {
    redirect("/"); 
  }

  return (
    <main className="min-h-screen px-6 pt-20">
      <h1>Profile</h1>
      <p>@{user.username ?? "user"}</p>
      <p>{user.email}</p>
      <p>{user.bio ?? "No bio yet."}</p>
    </main>
  );
}