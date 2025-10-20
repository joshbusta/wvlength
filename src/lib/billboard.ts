import axios from 'axios';
import { Album, BillboardResponse } from '../types/album';

// Sample albums used as fallback when Billboard API is unavailable
export function getSampleAlbums(): Album[] {
  return [
    { name: 'Midnights', artist: 'Taylor Swift' },
    { name: 'SOS', artist: 'SZA' },
    { name: 'Un Verano Sin Ti', artist: 'Bad Bunny' },
    { name: 'The Highlights', artist: 'The Weeknd' },
    { name: 'Lover', artist: 'Taylor Swift' },
  ];
}

/**
 * Fetches the top Billboard 200 albums from the external API
 * @param limit - Number of albums to return (default: 10)
 * @returns Promise resolving to array of albums
 * @throws Error if API request fails
 */
export async function fetchBillboard200(limit: number = 10): Promise<Album[]> {
  const response = await axios.request<BillboardResponse>({
    method: 'GET',
    url: 'https://raw.githubusercontent.com/KoreanThinker/billboard-json/main/billboard-200/recent.json'
  });

  if (response.data?.data) {
    return response.data.data.slice(0, limit).map(album => ({
      name: album.name,
      artist: album.artist
    }));
  }
  
  return [];
}
