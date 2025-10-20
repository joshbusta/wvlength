import { NextRequest, NextResponse } from 'next/server';
import fs from 'fs';
import { getDiscogsCacheDir, getDiscogsCacheFilePath, getDiscogsImageUrl } from '@/lib/discogsCache';

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const imageUrl = searchParams.get('url');
  const id = searchParams.get('id');
  
  console.log('Image cache API called with:', { imageUrl, id });
  
  if (!imageUrl || !id) {
    console.log('Missing parameters:', { imageUrl, id });
    return NextResponse.json({ error: 'Missing imageUrl or id parameter' }, { status: 400 });
  }

  try {
    // Check if image already exists locally
    const publicDir = getDiscogsCacheDir();
    const imagePath = getDiscogsCacheFilePath(id);
    
    console.log('Checking directory:', publicDir);
    console.log('Image path:', imagePath);
    
    // Ensure the discogs directory exists
    if (!fs.existsSync(publicDir)) {
      console.log('Creating directory:', publicDir);
      fs.mkdirSync(publicDir, { recursive: true });
    }
    
    // If image already exists, return the local path
    if (fs.existsSync(imagePath)) {
      console.log('Image already exists:', imagePath);
      return NextResponse.json({ 
        localPath: getDiscogsImageUrl(id),
        cached: true 
      });
    }
    
    console.log('Downloading image from:', imageUrl);
    // Download the image from Discogs
    const response = await fetch(imageUrl);
    if (!response.ok) {
      throw new Error(`Failed to download image: ${response.status}`);
    }
    
    const imageBuffer = await response.arrayBuffer();
    console.log('Downloaded image buffer size:', imageBuffer.byteLength);
    
    // Save the image to the local filesystem
    fs.writeFileSync(imagePath, Buffer.from(imageBuffer));
    console.log('Saved image to:', imagePath);
    
    return NextResponse.json({ 
      localPath: getDiscogsImageUrl(id),
      cached: false 
    });
    
  } catch (error) {
    console.error('Error downloading/saving image:', error);
    return NextResponse.json({ 
      error: 'Failed to download or save image',
      fallbackUrl: imageUrl 
    }, { status: 500 });
  }
}

// Lightweight endpoint to report whether the discogs cache directory has any files
export async function HEAD() {
  try {
    const publicDir = getDiscogsCacheDir();
    if (!fs.existsSync(publicDir)) {
      return new NextResponse(null, { status: 204, headers: { 'X-Discogs-Empty': 'true' } });
    }
    const entries = fs.readdirSync(publicDir).filter((name) => !name.startsWith('.'));
    const isEmpty = entries.length === 0;
    return new NextResponse(null, { status: 204, headers: { 'X-Discogs-Empty': isEmpty ? 'true' : 'false' } });
  } catch (error) {
    return new NextResponse(null, { status: 500, headers: { 'X-Discogs-Empty': 'unknown' } });
  }
}
