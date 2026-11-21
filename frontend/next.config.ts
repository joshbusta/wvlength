import type { NextConfig } from "next";

function r2RemotePattern() {
  const base = process.env.R2_PUBLIC_BASE_URL;
  if (!base) return null;
  try {
    const url = new URL(base);
    return {
      protocol: url.protocol.replace(":", "") as "https",
      hostname: url.hostname,
      port: "",
      pathname: "/**",
    };
  } catch {
    return null;
  }
}

const r2Pattern = r2RemotePattern();
const nextConfig: NextConfig = {
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'i.discogs.com',
        port: "",
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: 'i.scdn.co',
        port: "",
        pathname: '/image/**',
      },
      {
        // Cover Art Archive (profile review thumbnails). It redirects to archive.org.
        protocol: 'https',
        hostname: 'coverartarchive.org',
        port: "",
        pathname: '/release-group/**',
      },
      ...(r2Pattern ? [r2Pattern] : []),
    ],
  },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          {
            key: 'X-Frame-Options',
            value: 'DENY',
          },
          {
            key: 'X-Content-Type-Options',
            value: 'nosniff',
          },
          {
            key: 'Referrer-Policy',
            value: 'strict-origin-when-cross-origin',
          },
          {
            key: 'Permissions-Policy',
            value: 'camera=(), microphone=(), geolocation=()',
          },
        ],
      },
    ];
  },
};

export default nextConfig;
