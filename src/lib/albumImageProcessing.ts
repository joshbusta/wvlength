import { extractDominantColorFromImage } from './color';
import { isLocalDiscogsImage } from './discogsCache';

export interface ProcessAlbumImageOptions {
  imageUrl: string;
  albumName: string;
  fallbackColor?: string;
}

export interface ProcessAlbumImageResult {
  color: string;
  imageUrl: string;
  method: 'extracted' | 'fallback';
}

/**
 * Process an album image to extract a dominant color
 * Handles different image sources (Discogs, local cached, other local images)
 * Uses fallback colors when extraction is not possible (e.g., CORS issues)
 */
export async function processAlbumImage(options: ProcessAlbumImageOptions): Promise<ProcessAlbumImageResult> {
  const { imageUrl, albumName, fallbackColor = '#808080' } = options;
  
  console.log(`Processing album image: ${albumName} with image: ${imageUrl}`);
  
  // For Discogs images, we have CORS issues, so use fallback color
  // TODO: Consider using cached local versions of Discogs images instead
  if (imageUrl.includes('discogs.com')) {
    console.log(`Using fallback color for ${albumName} due to Discogs CORS (image: ${imageUrl})`);
    return {
      color: fallbackColor,
      imageUrl,
      method: 'fallback'
    };
  }
  
  // For local images (cached or other), try to extract colors directly
  if (isLocalDiscogsImage(imageUrl) || imageUrl.startsWith('/images/') || !imageUrl.includes('http')) {
    try {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      
      // Wait for the image to load and extract the dominant color
      const extractedColor = await new Promise<string>((resolve, reject) => {
        img.onload = () => {
          try {
            const color = extractDominantColorFromImage(img);
            resolve(color);
          } catch (error) {
            console.error(`Failed to extract color from image: ${imageUrl}`, error);
            reject(error);
          }
        };
        
        img.onerror = () => {
          console.error(`Failed to load image: ${imageUrl}`);
          reject(new Error(`Failed to load image: ${imageUrl}`));
        };
        
        img.src = imageUrl;
      });
      
      return {
        color: extractedColor,
        imageUrl,
        method: 'extracted'
      };
    } catch (error) {
      console.error(`Failed to process image: ${imageUrl}`, error);
      
      // Fallback to default color if image processing fails
      return {
        color: fallbackColor,
        imageUrl,
        method: 'fallback'
      };
    }
  }
  
  // For any other cases, use fallback color
  console.warn(`Unknown image source: ${imageUrl}, using fallback color`);
  return {
    color: fallbackColor,
    imageUrl,
    method: 'fallback'
  };
}

/**
 * Process multiple album images in parallel
 */
export async function processAlbumImages(
  albums: Array<{ imageUrl: string; albumName: string }>
): Promise<ProcessAlbumImageResult[]> {
  const promises = albums.map(album => 
    processAlbumImage({
      imageUrl: album.imageUrl,
      albumName: album.albumName
    })
  );
  
  return Promise.all(promises);
}

