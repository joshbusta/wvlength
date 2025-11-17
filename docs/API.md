# API Documentation

## Overview

The wvlength API provides access to album data through the Discogs API. All endpoints are proxied through our backend to protect API credentials and implement rate limiting.

## Base URL

```
http://localhost:3000/api
```

In production, replace with your deployed domain.

## Rate Limiting

All API endpoints are rate-limited to prevent abuse:

- **Limit**: 30 requests per minute per IP address
- **Headers**: Rate limit information is included in response headers

### Rate Limit Headers

```
X-RateLimit-Limit: 30
X-RateLimit-Remaining: 25
X-RateLimit-Reset: 2025-11-17T12:34:56.789Z
```

### Rate Limit Exceeded Response

**Status**: `429 Too Many Requests`

```json
{
  "error": "Rate limit exceeded",
  "message": "Too many requests. Please try again later.",
  "retryAfter": "2025-11-17T12:34:56.789Z"
}
```

## Authentication

No client-side authentication is required. The API proxy handles Discogs authentication automatically using server-side credentials.

## Endpoints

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

All errors follow this format:

```json
{
  "error": "Error type",
  "message": "Human-readable error message",
  "details": [] // Optional: validation errors or additional context
}
```

### HTTP Status Codes

| Code | Description |
|------|-------------|
| 200 | Success |
| 400 | Bad Request - Invalid parameters |
| 404 | Not Found - Resource doesn't exist |
| 429 | Too Many Requests - Rate limit exceeded |
| 500 | Internal Server Error |
| 503 | Service Unavailable - Discogs API down |

### Common Error Scenarios

**Validation Error**:
```json
{
  "error": "Validation failed",
  "details": [
    {
      "field": "type",
      "message": "Invalid type parameter"
    }
  ]
}
```

**Rate Limit Error**:
```json
{
  "error": "Rate limit exceeded",
  "message": "Too many requests. Please try again later.",
  "retryAfter": "2025-11-17T12:34:56.789Z"
}
```

**Server Error**:
```json
{
  "error": "Discogs API error: 500"
}
```

---

## Caching

API responses are cached to improve performance and reduce load on the Discogs API.

### Cache Headers

Successful responses include cache control headers:

```
Cache-Control: public, s-maxage=3600, stale-while-revalidate=86400
```

- **s-maxage**: Cache is fresh for 1 hour (3600 seconds)
- **stale-while-revalidate**: Stale cache can be served for 24 hours (86400 seconds) while revalidating

### Client-Side Caching

Browsers and CDNs will automatically cache responses based on these headers. For development, you can bypass cache using:

```bash
curl -H "Cache-Control: no-cache" "http://localhost:3000/api/discogs?type=search&q=test"
```

---

## Best Practices

### 1. Respect Rate Limits

Check rate limit headers and implement exponential backoff if you receive 429 responses:

```typescript
async function fetchWithRetry(url: string, maxRetries = 3) {
  for (let i = 0; i < maxRetries; i++) {
    const response = await fetch(url);
    
    if (response.status !== 429) {
      return response;
    }
    
    const retryAfter = response.headers.get('Retry-After');
    const delay = retryAfter ? parseInt(retryAfter) * 1000 : Math.pow(2, i) * 1000;
    
    await new Promise(resolve => setTimeout(resolve, delay));
  }
  
  throw new Error('Max retries exceeded');
}
```

### 2. Handle Errors Gracefully

Always handle errors and provide user feedback:

```typescript
try {
  const response = await fetch('/api/discogs?type=search&q=test');
  
  if (!response.ok) {
    const error = await response.json();
    console.error('API Error:', error);
    // Show user-friendly error message
  }
  
  const data = await response.json();
  // Process data
} catch (error) {
  console.error('Network Error:', error);
  // Show network error message
}
```

### 3. Validate Input

Validate user input before making API calls:

```typescript
function validateSearchQuery(query: string): boolean {
  return query.trim().length > 0;
}

function validateId(id: string): boolean {
  return /^\d+$/.test(id);
}
```

### 4. Use Caching

Leverage browser caching and consider implementing your own cache for frequently accessed data:

```typescript
const cache = new Map<string, { data: any; expiry: number }>();

async function cachedFetch(url: string, ttl = 60000) {
  const cached = cache.get(url);
  
  if (cached && cached.expiry > Date.now()) {
    return cached.data;
  }
  
  const response = await fetch(url);
  const data = await response.json();
  
  cache.set(url, {
    data,
    expiry: Date.now() + ttl
  });
  
  return data;
}
```

---

## Examples

### Search and Display Results

```typescript
async function searchAlbums(query: string) {
  const url = `/api/discogs?type=search&q=${encodeURIComponent(query)}`;
  
  try {
    const response = await fetch(url);
    
    if (!response.ok) {
      throw new Error(`HTTP error ${response.status}`);
    }
    
    const data = await response.json();
    
    return data.results.map((result: any) => ({
      id: result.id,
      title: result.title,
      artist: result.artist,
      year: result.year,
      image: result.cover_image
    }));
  } catch (error) {
    console.error('Search failed:', error);
    return [];
  }
}
```

### Get Master Release Details

```typescript
async function getMasterDetails(masterId: number) {
  const url = `/api/discogs?type=master&id=${masterId}`;
  
  try {
    const response = await fetch(url);
    
    if (!response.ok) {
      if (response.status === 404) {
        throw new Error('Album not found');
      }
      throw new Error(`HTTP error ${response.status}`);
    }
    
    const data = await response.json();
    
    return {
      title: data.title,
      artists: data.artists.map((a: any) => a.name).join(', '),
      year: data.year,
      genres: data.genres,
      image: data.images?.[0]?.uri
    };
  } catch (error) {
    console.error('Failed to fetch master:', error);
    throw error;
  }
}
```

---

## Support

For API issues or questions:
1. Check this documentation
2. Review error messages and status codes
3. Check rate limit headers
4. Open an issue on GitHub

---

**Last Updated**: November 17, 2025

