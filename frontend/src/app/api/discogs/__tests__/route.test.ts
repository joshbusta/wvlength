/**
 * Comprehensive unit tests for Discogs API route handler
 * 
 * Tests API functionality:
 * - Search requests
 * - Master release requests
 * - Release requests
 * - Error handling (400, 429)
 * - Cache headers
 * - Parameter validation
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { GET } from '../route';

// Mock the env module
vi.mock('@/config/env', () => ({
  env: {
    discogs: {
      consumerKey: 'test_key',
      consumerSecret: 'test_secret'
    }
  }
}));

// Mock global fetch
const mockFetch = vi.fn();
global.fetch = mockFetch;

describe('Discogs API Route', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('Search requests', () => {
    it('should handle valid search requests', async () => {
      const mockResponse = {
        results: [
          { id: 1, title: 'Test Album', artist: 'Test Artist' }
        ]
      };

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => mockResponse
      });

      const request = new Request('http://localhost/api/discogs?type=search&q=test');
      const response = await GET(request);

      expect(response.status).toBe(200);
      const data = await response.json();
      expect(data).toEqual(mockResponse);
      
      // Verify fetch was called with correct URL
      expect(mockFetch).toHaveBeenCalledWith(
        expect.stringContaining('api.discogs.com/database/search'),
        expect.any(Object)
      );
    });

    it('should return 400 when query parameter is missing', async () => {
      const request = new Request('http://localhost/api/discogs?type=search');
      const response = await GET(request);

      expect(response.status).toBe(400);
      const data = await response.json();
      expect(data.error).toBe('Validation failed');
      expect(data.details).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            field: 'q',
            message: expect.stringContaining('Query parameter'),
          }),
        ]),
      );
    });

    it('should encode query parameter correctly', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({ results: [] })
      });

      const request = new Request('http://localhost/api/discogs?type=search&q=Pink+Floyd');
      await GET(request);

      const fetchUrl = mockFetch.mock.calls[0][0];
      // URLSearchParams preserves + from the query string value "Pink Floyd" as +
      expect(fetchUrl).toContain('q=Pink+Floyd');
    });

    it('should include authentication credentials', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({ results: [] })
      });

      const request = new Request('http://localhost/api/discogs?type=search&q=test');
      await GET(request);

      const fetchUrl = mockFetch.mock.calls[0][0];
      expect(fetchUrl).toContain('key=test_key');
      expect(fetchUrl).toContain('secret=test_secret');
    });
  });

  describe('Master release requests', () => {
    it('should handle valid master requests', async () => {
      const mockMaster = {
        id: 123,
        title: 'Master Album',
        artists: [{ name: 'Artist' }]
      };

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => mockMaster
      });

      const request = new Request('http://localhost/api/discogs?type=master&id=123');
      const response = await GET(request);

      expect(response.status).toBe(200);
      const data = await response.json();
      expect(data).toEqual(mockMaster);
      
      expect(mockFetch).toHaveBeenCalledWith(
        expect.stringContaining('api.discogs.com/masters/123'),
        expect.any(Object)
      );
    });

    it('should return 400 when master ID is missing', async () => {
      const request = new Request('http://localhost/api/discogs?type=master');
      const response = await GET(request);

      expect(response.status).toBe(400);
      const data = await response.json();
      expect(data.error).toBe('Validation failed');
      expect(data.details).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            field: 'id',
            message: expect.stringContaining('Master ID'),
          }),
        ]),
      );
    });
  });

  describe('Release requests', () => {
    it('should handle valid release requests', async () => {
      const mockRelease = {
        id: 456,
        title: 'Release Album',
        artists: [{ name: 'Artist' }]
      };

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => mockRelease
      });

      const request = new Request('http://localhost/api/discogs?type=release&id=456');
      const response = await GET(request);

      expect(response.status).toBe(200);
      const data = await response.json();
      expect(data).toEqual(mockRelease);
      
      expect(mockFetch).toHaveBeenCalledWith(
        expect.stringContaining('api.discogs.com/releases/456'),
        expect.any(Object)
      );
    });

    it('should return 400 when release ID is missing', async () => {
      const request = new Request('http://localhost/api/discogs?type=release');
      const response = await GET(request);

      expect(response.status).toBe(400);
      const data = await response.json();
      expect(data.error).toBe('Validation failed');
      expect(data.details).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            field: 'id',
            message: expect.stringContaining('Release ID'),
          }),
        ]),
      );
    });
  });

  describe('Error handling', () => {
    it('should handle rate limit errors (429)', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
        status: 429,
        json: async () => ({ message: 'Rate limit exceeded' })
      });

      const request = new Request('http://localhost/api/discogs?type=search&q=test');
      const response = await GET(request);

      expect(response.status).toBe(429);
      const data = await response.json();
      expect(data.error).toContain('Rate limit exceeded');
    });

    it('should handle API errors with correct status codes', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
        status: 500,
        json: async () => ({ message: 'Server error' })
      });

      const request = new Request('http://localhost/api/discogs?type=search&q=test');
      const response = await GET(request);

      expect(response.status).toBe(500);
      const data = await response.json();
      expect(data.error).toContain('Discogs API error');
    });

    it('should handle 404 errors', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
        status: 404,
        json: async () => ({ message: 'Not found' })
      });

      const request = new Request('http://localhost/api/discogs?type=master&id=999999');
      const response = await GET(request);

      expect(response.status).toBe(404);
    });
  });

  describe('Cache headers', () => {
    it('should include cache headers in successful responses', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({ results: [] })
      });

      const request = new Request('http://localhost/api/discogs?type=search&q=test');
      const response = await GET(request);

      const cacheControl = response.headers.get('Cache-Control');
      expect(cacheControl).toBeTruthy();
      expect(cacheControl).toContain('public');
      expect(cacheControl).toContain('s-maxage=3600');
      expect(cacheControl).toContain('stale-while-revalidate=86400');
    });

    it('should not include cache headers in error responses', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
        status: 429,
        json: async () => ({ message: 'Rate limit' })
      });

      const request = new Request('http://localhost/api/discogs?type=search&q=test');
      const response = await GET(request);

      const cacheControl = response.headers.get('Cache-Control');
      expect(cacheControl).toBeNull();
    });
  });

  describe('Request headers', () => {
    it('should include User-Agent header', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({ results: [] })
      });

      const request = new Request('http://localhost/api/discogs?type=search&q=test');
      await GET(request);

      const fetchOptions = mockFetch.mock.calls[0][1];
      expect(fetchOptions.headers['User-Agent']).toBe('wvlength/1.0.0');
    });

    it('should include Accept header for JSON', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({ results: [] })
      });

      const request = new Request('http://localhost/api/discogs?type=search&q=test');
      await GET(request);

      const fetchOptions = mockFetch.mock.calls[0][1];
      expect(fetchOptions.headers['Accept']).toBe('application/json');
    });

    it('should disable caching for Discogs API requests', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({ results: [] })
      });

      const request = new Request('http://localhost/api/discogs?type=search&q=test');
      await GET(request);

      const fetchOptions = mockFetch.mock.calls[0][1];
      expect(fetchOptions.cache).toBe('no-store');
    });
  });

  describe('Search parameters', () => {
    it('should set correct search parameters', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({ results: [] })
      });

      const request = new Request('http://localhost/api/discogs?type=search&q=test');
      await GET(request);

      const fetchUrl = mockFetch.mock.calls[0][0];
      expect(fetchUrl).toContain('type=master');
      expect(fetchUrl).toContain('per_page=10');
    });

    it('should default to search type when type is not specified', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({ results: [] })
      });

      const request = new Request('http://localhost/api/discogs?q=test');
      await GET(request);

      const fetchUrl = mockFetch.mock.calls[0][0];
      expect(fetchUrl).toContain('database/search');
    });
  });

  describe('Invalid parameter combinations', () => {
    it('should handle missing query for default search', async () => {
      const request = new Request('http://localhost/api/discogs');
      const response = await GET(request);

      expect(response.status).toBe(400);
      const data = await response.json();
      expect(data.error).toBe('Validation failed');
      expect(data.details).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            field: 'q',
            message: expect.stringContaining('Query parameter'),
          }),
        ]),
      );
    });

    it('should reject invalid type', async () => {
      const request = new Request('http://localhost/api/discogs?type=invalid&q=test');
      const response = await GET(request);

      // Discriminated union only allows search | master | release
      expect(response.status).toBe(400);
      const data = await response.json();
      expect(data.error).toBe('Validation failed');
    });
  });

  describe('URL encoding', () => {
    it('should handle special characters in query', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({ results: [] })
      });

      const request = new Request('http://localhost/api/discogs?type=search&q=Pink+Floyd+%26+More');
      await GET(request);

      const fetchUrl = mockFetch.mock.calls[0][0];
      expect(fetchUrl).toBeTruthy();
    });

    it('should handle numeric IDs correctly', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({ id: 12345 })
      });

      const request = new Request('http://localhost/api/discogs?type=master&id=12345');
      await GET(request);

      const fetchUrl = mockFetch.mock.calls[0][0];
      expect(fetchUrl).toContain('masters/12345');
    });
  });
});

