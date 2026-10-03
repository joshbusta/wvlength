import { NextResponse } from 'next/server';
import fs from 'fs';
import { serverCache, clientCache, cacheUtils } from '@/features/discogs/services/discogsCache';

export async function GET() {
  if (process.env.VERCEL) {
    return NextResponse.json({ images: [] });
  }

  try {
    const publicDir = serverCache.getCacheDir();

    if (!fs.existsSync(publicDir)) {
      return NextResponse.json({ images: [] });
    }

    const entries = fs
      .readdirSync(publicDir, { withFileTypes: true })
      .filter((d) => d.isFile() && !d.name.startsWith('.') && /(\.jpg|\.jpeg|\.png|\.webp)$/i.test(d.name))
      .map((d) => d.name)
      .sort();

    const images = entries.map((filename) => {
      const id = cacheUtils.extractId(filename);
      const isThumb = cacheUtils.isThumbnail(filename);
      return {
        filename,
        id: isThumb ? `thumb_${id}` : id, // Keep thumb_ prefix in ID for consistency
        path: clientCache.getImageUrl(id, isThumb ? 'thumb' : 'master'),
      };
    });

    return NextResponse.json({ images });
  } catch {
    return NextResponse.json({ images: [], error: 'Failed to list images' }, { status: 500 });
  }
}


