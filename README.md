# wvlength

An immersive music visualization app that turns album artwork into dynamic color experiences — plus Google sign-in, profiles, and album reviews backed by Postgres (Neon) and MusicBrainz metadata.

## Features

- **Dynamic color extraction** from album artwork with scroll-synced gradients and vinyl animation
- **MusicBrainz** album metadata and Cover Art Archive covers; genres and styles from the Discogs data dumps (CC0)
- **Auth.js (NextAuth v5)** Google OAuth with database sessions (Prisma adapter)
- **Profiles** with usernames and bios (`/profile/[username]`, `/api/me`)
- **Reviews** — listen logs and optional 1–10 ratings per album
- **Prisma + Neon** for users, sessions, albums cache, and reviews
- **Type-safe** TypeScript + Zod validation; **Vitest** unit tests

## Prerequisites

- Node.js 18+
- npm (or yarn / pnpm / bun)
- A [Neon](https://neon.tech) (or other Postgres) database
- Google OAuth credentials ([Google Cloud Console](https://console.cloud.google.com/))

## Getting started

The Next.js app lives in **`frontend/`**. Run all install, env, DB, and scripts from there.

1. **Clone and enter the app**

   ```bash
   git clone <repository-url>
   cd wvlength/frontend
   ```

2. **Install dependencies**

   ```bash
   npm install
   ```

   `postinstall` runs `prisma generate`.

3. **Configure environment**

   Copy the example file and fill in values:

   ```bash
   cp .env.example .env.local
   ```

   Required variables (see [`frontend/.env.example`](frontend/.env.example)):

   | Variable | Purpose |
   |----------|---------|
   | `DATABASE_URL` | Neon/Postgres connection string |
   | `AUTH_SECRET` | Auth.js secret (`openssl rand -base64 32`) |
   | `AUTH_GOOGLE_ID` | Google OAuth client ID |
   | `AUTH_GOOGLE_SECRET` | Google OAuth client secret |
   | `CRON_SECRET` | Bearer token for the cron routes (`/api/cron/billboard`, `/api/cron/covers`) |
   | `PARSE_API_KEY`, `PARSE_SCRAPER_ID` | Billboard 200 chart (parse.bot), for the homepage |
   | `SPOTIFY_CLIENT_ID`, `SPOTIFY_CLIENT_SECRET` | Album search (until the catalog index replaces it) |
   | `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET`, `R2_PUBLIC_BASE_URL` | Cloudflare R2 bucket for cached album art |

   After migrating (step 4), run `npm run chart:refresh` once to fill the homepage.

   For Google OAuth, add authorized redirect URI:

   `http://localhost:3000/api/auth/callback/google`

4. **Apply database migrations**

   ```bash
   npm run db:migrate
   ```

5. **Start the dev server**

   ```bash
   npm run dev
   ```

   Open [http://localhost:3000](http://localhost:3000).

## Auth, profiles, and reviews

- **Sign-in**: Auth.js with Google; sessions stored in Postgres via the Prisma adapter (`frontend/src/auth.ts`).
- **Current user**: `GET` / `PATCH` [`/api/me`](docs/API.md) — username (3–20 chars, `[a-z0-9_]`, reserved names blocked) and bio.
- **Album page**: MusicBrainz release group stored in Postgres, cover in R2; reviews listed with optional `myReview` when signed in.
- **Create review**: `POST /api/albums/[id]/reviews` — listen-only (null rating/body) or rated review; one review per user per album.
- **Edit / delete**: `PATCH` / `DELETE /api/reviews/[id]` — owner only (401 / 403 / 404 as documented).

Typed env access (warns if missing; never logs secret values): [`frontend/src/config/env.ts`](frontend/src/config/env.ts).

## Project structure

```
wvlength/
├── docs/
│   └── API.md                 # HTTP API reference
├── frontend/                  # Next.js app (run scripts here)
│   ├── .env.example
│   ├── prisma/                # Schema + migrations
│   ├── package.json
│   └── src/
│       ├── app/               # App Router pages + API routes
│       │   ├── api/
│       │   │   ├── auth/      # Auth.js handlers
│       │   │   ├── me/        # Current user profile
│       │   │   ├── albums/    # Album + create review
│       │   │   ├── reviews/   # PATCH/DELETE review
│       │   ├── album/         # Album detail + reviews UI
│       │   ├── profile/       # Public profiles
│       │   └── search/
│       ├── auth.ts            # Auth.js config (Google + Prisma)
│       ├── config/env.ts
│       ├── features/          # auth, albums, discogs, profile, reviews, visualizer
│       └── shared/
└── README.md
```

## Scripts

From `frontend/`:

```bash
npm run chart:refresh  # Replaces current Billboard 200
npm run dev            # Dev server (Turbopack)
npm run build          # Production build
npm start              # Production server
npm run lint           # ESLint
npm test               # Vitest
npm run test:ui        # Vitest UI
npm run test:coverage  # Coverage report
npm run format         # Prettier write
npm run format:check   # Prettier check
npm run db:generate    # prisma generate
npm run db:migrate     # prisma migrate dev
npm run db:migrate:deploy  # prisma migrate deploy (production)
npm run db:studio      # Prisma Studio
```

## Deploying to Vercel

The Next.js app is deployed from the **`frontend`** directory.

1. **Vercel project**
   - **Root Directory**: `frontend`
   - Framework preset: Next.js (default)
   - Build command: `npm run build` (default)
   - Install command: `npm install` (runs `postinstall` → `prisma generate`)

2. **Environment variables** (Project → Settings → Environment Variables)

   | Variable | Notes |
   |----------|--------|
   | `DATABASE_URL` | Neon Postgres; use the **pooled** connection string in production (see [Neon connection pooling](https://neon.tech/docs/connect/connection-pooling)) |
   | `AUTH_SECRET` | Same as local (`openssl rand -base64 32`) |
   | `AUTH_GOOGLE_ID` | Google OAuth client ID |
   | `AUTH_GOOGLE_SECRET` | Google OAuth client secret |
   | `DISCOGS_CONSUMER_KEY` | Optional |
   | `DISCOGS_CONSUMER_SECRET` | Optional |
   | `CRON_SECRET` | Random secret; Vercel Cron sends it as a bearer token to `/api/cron/billboard` |
   | `R2_ACCOUNT_ID` | Cloudflare account ID |
   | `R2_ACCESS_KEY_ID` | R2 API token access key |
   | `R2_SECRET_ACCESS_KEY` | R2 API token secret |
   | `R2_BUCKET` | Bucket name |
   | `R2_PUBLIC_BASE_URL` | Public bucket origin, no trailing slash |
   | `AUTH_URL` | Optional on Vercel; Auth.js uses `trustHost` so the deployment URL is trusted without setting this |

3. **Database migrations (production)**

   Before the first deploy (or when new migrations exist), apply migrations against the **production** database from your machine:

   ```bash
   cd frontend
   DATABASE_URL="your_neon_production_url" npm run db:migrate:deploy
   ```

   Do not run `db:migrate` (`migrate dev`) against production.

4. **Google OAuth**

   In [Google Cloud Console](https://console.cloud.google.com/) → your OAuth client → **Authorized redirect URIs**, add:

   `https://<your-vercel-domain>/api/auth/callback/google`

   Keep `http://localhost:3000/api/auth/callback/google` for local development.

5. **Album art (Cloudflare R2)**

   Album artwork is stored in a public-read R2 bucket. The server downloads each Cover Art Archive image once, uploads it to `albums/{albumId}.jpg`, and saves the public URL and extracted vinyl color on the `Album` row. Before the first deploy:

   - Create the bucket and enable public access (r2.dev subdomain or a custom domain).
   - Create an R2 API token with object read/write on that bucket.
   - Set the five `R2_*` variables above. `R2_PUBLIC_BASE_URL` has no trailing slash, and its host must be allowed in `next.config.ts` `images.remotePatterns`.

6. **Weekly chart refresh**

   `vercel.json` schedules `GET /api/cron/billboard` for Wednesdays at 13:00 UTC and `GET /api/cron/covers` (retry missing covers) daily at 14:00 UTC. Vercel sends `Authorization: Bearer $CRON_SECRET`. After the first deploy, run `npm run chart:refresh` against production (or trigger the cron from the Vercel dashboard) so the homepage is not empty until the next Wednesday.

## Testing

Unit and route tests use Vitest. API routes are exercised by calling handlers directly with `Request` objects; auth and Prisma are mocked (`getCurrentUser`, `@/shared/lib/db`).

```bash
cd frontend && npm test
```

## API documentation

See [docs/API.md](docs/API.md) for `/api/me`, albums, and reviews (session auth).

## Security notes

- Rate limiting on API routes
- Zod validation on request bodies and query params
- Secrets only via env; `env.ts` exposes configuration flags, not secret values in logs

## License

Private — not currently licensed for public use.

---

**Find your frequency.**
