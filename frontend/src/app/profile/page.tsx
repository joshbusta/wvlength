import { redirect } from "next/navigation";
import { getCurrentUser } from "@/features/auth/getCurrentUser";

export default async function ProfilePage() {
  const user = await getCurrentUser();

  if (!user?.username) {
    redirect("/"); 
  }

  redirect(`/profile/${user.username}`);

}