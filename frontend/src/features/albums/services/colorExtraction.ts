import { extractDominantColorFromImage } from '@/shared/lib/color';
import { clientCache } from '@/features/discogs/services/discogsCache';
import { logger } from '@/shared/utils/logger';

const log = logger.context('AlbumImageProcessing');

/**
 * In-memory cache for extracted colors
 * Maps image URL to extracted color
 */
const colorCache = new Map<string, string>();

/**
 * Clear the color cache (useful for testing or memory management)
 */
export function clearColorCache(): void {
  colorCache.clear();
  log.debug('Color cache cleared');
}

/**
 * Get cache statistics
 */
export function getColorCacheStats(): { size: number; keys: string[] } {
  return {
    size: colorCache.size,
    keys: Array.from(colorCache.keys())
  };
}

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
 * Caches extracted colors to avoid reprocessing
 */
export async function processAlbumImage(options: ProcessAlbumImageOptions): Promise<ProcessAlbumImageResult> {
  const { imageUrl, albumName, fallbackColor = '#808080' } = options;
  
  // Check cache first
  const cachedColor = colorCache.get(imageUrl);
  if (cachedColor) {
    log.debug('Using cached color', { albumName, imageUrl, color: cachedColor });
    return {
      color: cachedColor,
      imageUrl,
      method: 'extracted'
    };
  }
  
  log.debug('Processing album image', { albumName, imageUrl });
  
  // For Discogs images, we have CORS issues, so use fallback color
  // TODO: Consider using cached local versions of Discogs images instead
  if (imageUrl.includes('discogs.com')) {
    log.debug('Using fallback color due to Discogs CORS', { albumName, imageUrl });
    // Cache the fallback color too
    colorCache.set(imageUrl, fallbackColor);
    return {
      color: fallbackColor,
      imageUrl,
      method: 'fallback'
    };
  }
  
  // For local images (cached or other), try to extract colors directly
  if (clientCache.isLocalImage(imageUrl) || imageUrl.startsWith('/images/') || !imageUrl.includes('http')) {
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
            log.error('Failed to extract color from image', { imageUrl, error });
            reject(error);
          }
        };
        
        img.onerror = () => {
          log.error('Failed to load image', { imageUrl });
          reject(new Error(`Failed to load image: ${imageUrl}`));
        };
        
        img.src = imageUrl;
      });
      
      // Cache the extracted color
      colorCache.set(imageUrl, extractedColor);
      log.debug('Cached extracted color', { imageUrl, color: extractedColor });
      
      return {
        color: extractedColor,
        imageUrl,
        method: 'extracted'
      };
    } catch (error) {
      log.error('Failed to process image', { imageUrl, error });
      
      // Cache the fallback color
      colorCache.set(imageUrl, fallbackColor);
      
      // Fallback to default color if image processing fails
      return {
        color: fallbackColor,
        imageUrl,
        method: 'fallback'
      };
    }
  }
  
  // For any other cases, use fallback color
  log.warn('Unknown image source, using fallback color', { imageUrl });
  colorCache.set(imageUrl, fallbackColor);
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

