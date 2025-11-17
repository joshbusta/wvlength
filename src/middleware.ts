/**
 * Next.js Middleware for rate limiting API requests
 * 
 * Implements IP-based rate limiting to prevent abuse
 * Uses in-memory storage with automatic cleanup
 */

import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

// Rate limit configuration
const RATE_LIMIT_WINDOW_MS = 60 * 1000; // 1 minute
const MAX_REQUESTS_PER_WINDOW = 30; // 30 requests per minute per IP

// In-memory storage for rate limiting
interface RateLimitEntry {
  count: number;
  resetTime: number;
}

const rateLimitStore = new Map<string, RateLimitEntry>();

// Cleanup old entries every 5 minutes
setInterval(() => {
  const now = Date.now();
  for (const [ip, entry] of rateLimitStore.entries()) {
    if (entry.resetTime < now) {
      rateLimitStore.delete(ip);
    }
  }
}, 5 * 60 * 1000);

/**
 * Get client IP address from request
 */
function getClientIp(request: NextRequest): string {
  // Try various headers for IP address
  const forwarded = request.headers.get('x-forwarded-for');
  const realIp = request.headers.get('x-real-ip');
  const cfConnectingIp = request.headers.get('cf-connecting-ip');
  
  if (forwarded) {
    // x-forwarded-for can contain multiple IPs, use the first one
    return forwarded.split(',')[0].trim();
  }
  
  if (realIp) {
    return realIp;
  }
  
  if (cfConnectingIp) {
    return cfConnectingIp;
  }
  
  // Fallback to a default value (this shouldn't happen in production)
  return 'unknown';
}

/**
 * Check if request should be rate limited
 */
function shouldRateLimit(ip: string): boolean {
  const now = Date.now();
  const entry = rateLimitStore.get(ip);
  
  if (!entry || entry.resetTime < now) {
    // Create new entry or reset expired one
    rateLimitStore.set(ip, {
      count: 1,
      resetTime: now + RATE_LIMIT_WINDOW_MS
    });
    return false;
  }
  
  if (entry.count >= MAX_REQUESTS_PER_WINDOW) {
    return true;
  }
  
  // Increment count
  entry.count++;
  return false;
}

/**
 * Get rate limit info for response headers
 */
function getRateLimitHeaders(ip: string) {
  const entry = rateLimitStore.get(ip);
  
  if (!entry) {
    return {
      'X-RateLimit-Limit': MAX_REQUESTS_PER_WINDOW.toString(),
      'X-RateLimit-Remaining': MAX_REQUESTS_PER_WINDOW.toString(),
      'X-RateLimit-Reset': new Date(Date.now() + RATE_LIMIT_WINDOW_MS).toISOString()
    };
  }
  
  const remaining = Math.max(0, MAX_REQUESTS_PER_WINDOW - entry.count);
  
  return {
    'X-RateLimit-Limit': MAX_REQUESTS_PER_WINDOW.toString(),
    'X-RateLimit-Remaining': remaining.toString(),
    'X-RateLimit-Reset': new Date(entry.resetTime).toISOString()
  };
}

/**
 * Middleware function
 */
export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  
  // Only apply rate limiting to API routes
  if (!pathname.startsWith('/api/')) {
    return NextResponse.next();
  }
  
  const ip = getClientIp(request);
  
  // Check if rate limit exceeded
  if (shouldRateLimit(ip)) {
    const entry = rateLimitStore.get(ip);
    const resetTime = entry ? new Date(entry.resetTime).toISOString() : 'soon';
    
    return NextResponse.json(
      {
        error: 'Rate limit exceeded',
        message: 'Too many requests. Please try again later.',
        retryAfter: resetTime
      },
      {
        status: 429,
        headers: {
          'Retry-After': Math.ceil(RATE_LIMIT_WINDOW_MS / 1000).toString(),
          ...getRateLimitHeaders(ip)
        }
      }
    );
  }
  
  // Add rate limit headers to successful response
  const response = NextResponse.next();
  const headers = getRateLimitHeaders(ip);
  
  Object.entries(headers).forEach(([key, value]) => {
    response.headers.set(key, value);
  });
  
  return response;
}

/**
 * Configure which routes the middleware should run on
 */
export const config = {
  matcher: '/api/:path*'
};

