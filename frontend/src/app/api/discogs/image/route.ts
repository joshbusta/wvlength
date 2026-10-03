import { NextRequest, NextResponse } from 'next/server';
import fs from 'fs';
import { serverCache, clientCache } from '@/features/discogs/services/discogsCache';
import { logger } from '@/shared/utils/logger';

const log = logger.context('DiscogsImageAPI');

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const imageUrl = searchParams.get('url');
  const id = searchParams.get('id');
  
  log.debug('Image cache API called', { imageUrl, id });
  
  if (!imageUrl || !id) {
    log.warn('Missing parameters', { imageUrl, id });
    return NextResponse.json({ error: 'Missing imageUrl or id parameter' }, { status: 400 });
  }

  // Vercel serverless has no persistent disk under public/discogs — use the remote URL on the client.
  if (process.env.VERCEL) {
    return NextResponse.json({
      localPath: imageUrl,
      remoteUrl: imageUrl,
      useRemote: true,
      cached: false,
    });
  }

  try {
    // Check if image already exists locally
    const publicDir = serverCache.getCacheDir();
    const imagePath = serverCache.getFilePath(id);
    
    log.debug('Checking cache directory', { publicDir, imagePath });
    
    // Ensure the discogs directory exists
    if (!fs.existsSync(publicDir)) {
      log.info('Creating cache directory', { publicDir });
      fs.mkdirSync(publicDir, { recursive: true });
    }
    
    // If image already exists, return the local path
    if (fs.existsSync(imagePath)) {
      log.debug('Image already exists in cache', { imagePath });
      return NextResponse.json({ 
        localPath: clientCache.getImageUrl(id),
        cached: true 
      });
    }
    
    log.debug('Downloading image', { imageUrl });
    // Download the image from Discogs
    const response = await fetch(imageUrl);
    if (!response.ok) {
      throw new Error(`Failed to download image: ${response.status}`);
    }
    
    const imageBuffer = await response.arrayBuffer();
    log.debug('Downloaded image buffer', { size: imageBuffer.byteLength });
    
    // Save the image to the local filesystem
    fs.writeFileSync(imagePath, Buffer.from(imageBuffer));
    log.info('Saved image to cache', { imagePath });
    
    return NextResponse.json({ 
      localPath: clientCache.getImageUrl(id),
      cached: false 
    });
    
  } catch (error) {
    log.error('Error downloading/saving image', error);
    return NextResponse.json({ 
      error: 'Failed to download or save image',
      fallbackUrl: imageUrl 
    }, { status: 500 });
  }
}

// Lightweight endpoint to report whether the discogs cache directory has any files
export async function HEAD() {
  if (process.env.VERCEL) {
    return new NextResponse(null, { status: 204, headers: { 'X-Discogs-Empty': 'true' } });
  }

  try {
    const publicDir = serverCache.getCacheDir();
    if (!fs.existsSync(publicDir)) {
      return new NextResponse(null, { status: 204, headers: { 'X-Discogs-Empty': 'true' } });
    }
    const entries = fs.readdirSync(publicDir).filter((name) => !name.startsWith('.'));
    const isEmpty = entries.length === 0;
    return new NextResponse(null, { status: 204, headers: { 'X-Discogs-Empty': isEmpty ? 'true' : 'false' } });
  } catch {
    return new NextResponse(null, { status: 500, headers: { 'X-Discogs-Empty': 'unknown' } });
  }
}
