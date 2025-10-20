import { NextResponse } from 'next/server';
import fs from 'fs';
import { getDiscogsCacheDir, getDiscogsImageUrl, extractIdFromFilename } from '@/lib/discogsCache';

export async function GET() {
  try {
    const publicDir = getDiscogsCacheDir();

    if (!fs.existsSync(publicDir)) {
      return NextResponse.json({ images: [] });
    }

    const entries = fs
      .readdirSync(publicDir, { withFileTypes: true })
      .filter((d) => d.isFile() && !d.name.startsWith('.') && /(\.jpg|\.jpeg|\.png|\.webp)$/i.test(d.name))
      .map((d) => d.name)
      .sort();

    const images = entries.map((filename) => {
      const id = extractIdFromFilename(filename);
      const isThumb = filename.startsWith('thumb_');
      return {
        filename,
        id: isThumb ? `thumb_${id}` : id, // Keep thumb_ prefix in ID for consistency
        path: getDiscogsImageUrl(id, isThumb ? 'thumb' : 'master'),
      };
    });

    return NextResponse.json({ images });
  } catch (error) {
    return NextResponse.json({ images: [], error: 'Failed to list images' }, { status: 500 });
  }
}


