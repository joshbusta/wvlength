# API Documentation

## Overview

The wvlength API exposes authenticated profile and review endpoints, album search, and cron jobs. App code lives under `frontend/`; the base URL below assumes the Next.js dev server.

## Base URL

```
http://localhost:3000/api
```

In production, replace with your deployed domain.

## Rate Limiting

API endpoints may be rate-limited to prevent abuse:

- **Limit**: 30 requests per minute per IP address (where middleware applies)
- **Headers**: Rate limit information may be included in response headers

### Rate Limit Exceeded Response

**Status**: `429 Too Many Requests`

```json
{
  "error": "Rate limit exceeded",
  "message": "Too many requests. Please try again later.",
  "retryAfter": "2025-11-17T12:34:56.789Z"
}
```markdown
### GET /api/cron/billboard
Replaces the homepage Billboard set. Scheduled Wednesdays at 13:00 UTC.

Requires `Authorization: Bearer <CRON_SECRET>`.
Missing or wrong credentials return `401`. A completed run retruns `{"ok": true}` even when the set was left unchanged; check the server logs for `Replaced homepage set`.

## Authentication

### Session auth (profiles & reviews)

User endpoints require an **Auth.js database session** (Google OAuth). The browser sends the session cookie automatically.

| Status | When |
|--------|------|
| `401 Unauthorized` | No valid session / `getCurrentUser()` returns null |
| `403 Forbidden` | Authenticated but not the resource owner |
| `409 Conflict` | Unique constraint (username taken, duplicate review) |

Unauthenticated example response:

```json
{ "error": "Unauthorized" }
```

---

## Endpoints

### Current user — `GET /api/me`

Returns the signed-in user (after username auto-assignment on first login when needed).

**Auth**: required

**Success** (`200`):

```json
{
  "user": {
    "id": "clx...",
    "email": "you@gmail.com",
    "name": "You",
    "image": "https://...",
    "username": "you",
    "bio": null,
    "createdAt": "2026-01-01T00:00:00.000Z"
  }
}
```

**Errors**: `401`

---

### Update profile — `PATCH /api/me`

**Auth**: required  
**Body** (JSON): at least one of `username`, `bio`

| Field | Rules |
|-------|--------|
| `username` | 3–20 chars, lowercase `[a-z0-9_]`, not reserved (`me`, `api`, `search`, `album`, `profile`, `login`, `admin`, `dev`) |
| `bio` | max 500 chars; empty string is stored as `null` |

**Example**:

```bash
curl -X PATCH http://localhost:3000/api/me \
  -H "Content-Type: application/json" \
  --cookie "authjs.session-token=..." \
  -d '{"username":"josue","bio":"crate digger"}'
```

**Success** (`200`): `{ "user": { ... } }` (same shape as GET)

**Errors**:

| Status | Cause |
|--------|--------|
| `401` | Not signed in |
| `400` | Invalid JSON or validation failed (`details` array) |
| `409` | `{ "error": "Username taken" }` (Prisma `P2002`) |

---

### Create review — `POST /api/albums/[id]/reviews`

**Auth**: required  
**Body** (JSON): all fields optional (listen-only allowed)

| Field | Rules |
|-------|--------|
| `rating` | integer 1–10, or `null` |
| `body` | string max 2000 (trimmed), or `null` |
| `isFirstListen` | boolean; defaults to `true` if omitted |

One review per user per album.

**Example (listen-only)**:

```bash
curl -X POST http://localhost:3000/api/albums/clx_album/reviews \
  -H "Content-Type: application/json" \
  --cookie "authjs.session-token=..." \
  -d '{"rating":null,"body":null}'
```

**Success** (`201`): `{ "review": { ... } }` (serialized review with `user`)

**Errors**:

| Status | Cause |
|--------|--------|
| `400` | Invalid JSON or validation failed |
| `401` | Not signed in |
| `404` | No album with this `Album.id` |
| `409` | `{ "error": "You already reviewed this album" }` |

---

### Update review — `PATCH /api/reviews/[id]`

**Auth**: required (must own the review)  
**Body**: at least one of `rating`, `body`, `isFirstListen` (same field rules as create)

**Success** (`200`): `{ "review": { ... } }`

**Errors**:

| Status | Cause |
|--------|--------|
| `401` | Not signed in |
| `403` | `{ "error": "Forbidden" }` — not the owner |
| `404` | `{ "error": "Not found" }` |
| `400` | Invalid JSON or validation failed (e.g. empty body) |

---

### Delete review — `DELETE /api/reviews/[id]`

**Auth**: required (must own the review)

**Success** (`204` No Content) — empty body

**Errors**: `401`, `403`, `404` (same ownership rules as PATCH)

---

## Error Handling

### Standard Error Response Format

Many errors follow this shape:

```json
{
  "error": "Error type",
  "message": "Human-readable error message",
  "details": []
}
```

Validation failures from profile/review routes typically use:

```json
{
  "error": "Validation failed",
  "details": [
    { "field": "username", "message": "Username must be at least 3 characters" }
  ]
}
```

### HTTP Status Codes

| Code | Description |
|------|-------------|
| 200 | Success |
| 201 | Created (new review) |
| 204 | No Content (review deleted) |
| 400 | Bad Request — invalid JSON or validation |
| 401 | Unauthorized — no session |
| 403 | Forbidden — not the owner |
| 404 | Not Found |
| 409 | Conflict — unique constraint |
| 429 | Too Many Requests |
| 500 | Internal Server Error |
| 503 | Service Unavailable |

---

## Best Practices

1. Prefer the session cookie for authenticated routes; do not put secrets in client code.
2. Handle `401` by prompting sign-in; handle `409` for duplicate reviews / taken usernames.
3. Validate IDs and ratings client-side before calling the API (Zod schemas live under `features/*/schemas.ts`).
4. Respect the app's rate limits; back off on `429`.

---

## Support

1. Check this documentation and [`frontend/.env.example`](../frontend/.env.example)
2. Review status codes and `details` on validation errors
3. Open an issue on GitHub

---

**Last Updated**: September 29, 2026
