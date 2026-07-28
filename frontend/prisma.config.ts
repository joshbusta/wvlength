// Prisma CLI config (migrate, generate, studio).
// App runtime uses DATABASE_URL via src/shared/lib/db.ts — not this file.
import { config } from "dotenv";
import { defineConfig } from "prisma/config";

// Prefer Next.js local env (Neon). Only fall back to .env if DATABASE_URL unset.
config({ path: ".env.local" });
if (!process.env.DATABASE_URL) {
  config({ path: ".env" });
}

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
  },
  datasource: {
    url: process.env["DATABASE_URL"],
  },
});
