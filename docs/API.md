# API Documentation

## Overview

The wvlength API proxies Discogs metadata and exposes authenticated profile and review endpoints. App code lives under `frontend/`; the base URL below assumes the Next.js dev server.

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

### Discogs proxy

No client-side Discogs credentials are required. The `/api/discogs` proxy uses server-side `DISCOGS_CONSUMER_KEY` / `DISCOGS_CONSUMER_SECRET` when configured.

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

### Album by Discogs master — `GET /api/albums/[masterId]`

Loads a cached album (or fetches Discogs master + caches it), lists reviews, and includes `myReview` when the caller is signed in.

**Auth**: optional (affects `myReview` only)

**Path**: `masterId` — positive integer Discogs master ID

**Success** (`200`):

```json
{
  "album": {
    "id": "clx_album",
    "discogsMasterId": 123456,
    "title": "Dark Side of the Moon",
    "artist": "Pink Floyd",
    "artworkUrl": "https://...",
    "cachedAt": "2026-01-01T00:00:00.000Z"
  },
  "reviews": [
    {
      "id": "clx_review",
      "rating": 9,
      "body": "Timeless",
      "isFirstListen": false,
      "createdAt": "2026-01-02T00:00:00.000Z",
      "updatedAt": "2026-01-02T00:00:00.000Z",
      "user": {
        "id": "clx_user",
        "username": "josue",
        "image": null
      }
    }
  ],
  "myReview": null
}
```

**Errors**:

| Status | Cause |
|--------|--------|
| `400` | Invalid master ID |
| `404` | Album not found on Discogs |
| `429` | Discogs rate limit |

---

### Create review — `POST /api/albums/[masterId]/reviews`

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
curl -X POST http://localhost:3000/api/albums/123456/reviews \
  -H "Content-Type: application/json" \
  --cookie "authjs.session-token=..." \
  -d '{"rating":null,"body":null}'
```

**Success** (`201`): `{ "review": { ... } }` (serialized review with `user`)

**Errors**:

| Status | Cause |
|--------|--------|
| `400` | Invalid master ID, invalid JSON, or validation failed |
| `401` | Not signed in |
| `404` | Album not found on Discogs (when not cached) |
| `409` | `{ "error": "You already reviewed this album" }` |
| `429` | Discogs rate limit while caching |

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

### Search Albums

Search for albums on Discogs.

**Endpoint**: `GET /api/discogs`

**Parameters**:
- `type` (required): Must be `"search"`
- `q` (required): Search query string (minimum 1 character)

**Example Request**:
```bash
curl "http://localhost:3000/api/discogs?type=search&q=Pink+Floyd"
```

**Success Response** (200 OK):
```json
{
  "pagination": {
    "page": 1,
    "pages": 100,
    "per_page": 5,
    "items": 500
  },
  "results": [
    {
      "id": 123456,
      "type": "master",
      "title": "Dark Side of the Moon",
      "artist": "Pink Floyd",
      "year": "1973",
      "thumb": "https://example.com/thumb.jpg",
      "cover_image": "https://example.com/cover.jpg"
    }
  ]
}
```

**Error Responses**:

*Missing Query Parameter* (400 Bad Request):
```json
{
  "error": "Validation failed",
  "details": [
    {
      "field": "q",
      "message": "Query parameter is required and must not be empty"
    }
  ]
}
```

---

### Get Master Release

Retrieve detailed information about a master release.

**Endpoint**: `GET /api/discogs`

**Parameters**:
- `type` (required): Must be `"master"`
- `id` (required): Master release ID (numeric string)

**Example Request**:
```bash
curl "http://localhost:3000/api/discogs?type=master&id=123456"
```

**Success Response** (200 OK):
```json
{
  "id": 123456,
  "title": "Dark Side of the Moon",
  "year": 1973,
  "artists": [
    {
      "id": 45,
      "name": "Pink Floyd"
    }
  ],
  "genres": ["Rock", "Progressive Rock"],
  "styles": ["Psychedelic Rock", "Art Rock"],
  "images": [
    {
      "type": "primary",
      "uri": "https://example.com/image.jpg",
      "width": 600,
      "height": 600
    }
  ],
  "tracklist": [
    {
      "position": "A1",
      "title": "Speak to Me",
      "duration": "1:30"
    }
  ]
}
```

**Error Responses**:

*Missing ID* (400 Bad Request):
```json
{
  "error": "Validation failed",
  "details": [
    {
      "field": "id",
      "message": "Master ID must be a valid number"
    }
  ]
}
```

*Not Found* (404 Not Found):
```json
{
  "error": "Discogs API error: 404"
}
```

---

### Get Release

Retrieve detailed information about a specific release.

**Endpoint**: `GET /api/discogs`

**Parameters**:
- `type` (required): Must be `"release"`
- `id` (required): Release ID (numeric string)

**Example Request**:
```bash
curl "http://localhost:3000/api/discogs?type=release&id=789012"
```

**Success Response** (200 OK):
```json
{
  "id": 789012,
  "title": "Dark Side of the Moon",
  "year": 1973,
  "artists": [
    {
      "id": 45,
      "name": "Pink Floyd"
    }
  ],
  "labels": [
    {
      "name": "Harvest",
      "catno": "SHVL 804"
    }
  ],
  "formats": [
    {
      "name": "Vinyl",
      "qty": "1",
      "descriptions": ["LP", "Album"]
    }
  ],
  "images": [
    {
      "type": "primary",
      "uri": "https://example.com/image.jpg",
      "width": 600,
      "height": 600
    }
  ]
}
```

**Error Responses**:

*Invalid ID Format* (400 Bad Request):
```json
{
  "error": "Validation failed",
  "details": [
    {
      "field": "id",
      "message": "Release ID must be a valid number"
    }
  ]
}
```

---

### Get Cached Image List

Retrieve list of locally cached album images.

**Endpoint**: `GET /api/discogs/image/list`

**Parameters**: None

**Example Request**:
```bash
curl "http://localhost:3000/api/discogs/image/list"
```

**Success Response** (200 OK):
```json
{
  "images": [
    {
      "id": "123456",
      "path": "/discogs/123456.jpg"
    },
    {
      "id": "789012",
      "path": "/discogs/789012.jpg"
    }
  ]
}
```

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

## Caching

Discogs proxy responses are cached to reduce load on the upstream API.

### Cache Headers

Successful Discogs proxy responses include:

```
Cache-Control: public, s-maxage=3600, stale-while-revalidate=86400
```

- **s-maxage**: fresh for 1 hour
- **stale-while-revalidate**: stale cache may be served for 24 hours while revalidating

Album rows are also upserted into Postgres when masters are fetched for album/review flows.

---

## Best Practices

1. Prefer the session cookie for authenticated routes; do not put secrets in client code.
2. Handle `401` by prompting sign-in; handle `409` for duplicate reviews / taken usernames.
3. Validate IDs and ratings client-side before calling the API (Zod schemas live under `features/*/schemas.ts`).
4. Respect Discogs and app rate limits; back off on `429`.

---

## Support

1. Check this documentation and [`frontend/.env.example`](../frontend/.env.example)
2. Review status codes and `details` on validation errors
3. Open an issue on GitHub

---

**Last Updated**: September 29, 2026
