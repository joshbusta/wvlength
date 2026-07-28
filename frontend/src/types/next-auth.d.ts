import { DefaultSession } from "next-auth";

declare module "next-auth" {
  interface Session {
    user: DefaultSession["user"] & {
      id: string;
      username?: string | null;
      bio?: string | null;
    };
  }

  interface User {
    username?: string | null;
    bio?: string | null;
  }
}

declare module "next-auth/adapters" {
  interface AdapterUser {
    username?: string | null;
    bio?: string | null;
  }
}
