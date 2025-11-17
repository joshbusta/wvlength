import { DiscogsMaster, DiscogsRelease, DiscogsSearchResponse } from '../types/discogs';

export class DiscogsApiClient {
  private baseUrl: string;

  constructor(baseUrl: string = '/api/discogs') {
    this.baseUrl = baseUrl;
  }

  /**
   * Search for albums on Discogs
   */
  async search(query: string): Promise<DiscogsSearchResponse> {
    const response = await fetch(`${this.baseUrl}?type=search&q=${encodeURIComponent(query)}`);
    
    if (!response.ok) {
      throw new Error(`Search failed: ${response.status}`);
    }
    
    return response.json();
  }

  /**
   * Get master release data by ID
   */
  async getMaster(masterId: number): Promise<DiscogsMaster> {
    const response = await fetch(`${this.baseUrl}?type=master&id=${masterId}`);
    
    if (!response.ok) {
      throw new Error(`Master fetch failed: ${response.status}`);
    }
    
    return response.json();
  }

  /**
   * Get release data by ID
   */
  async getRelease(releaseId: number): Promise<DiscogsRelease> {
    const response = await fetch(`${this.baseUrl}?type=release&id=${releaseId}`);
    
    if (!response.ok) {
      throw new Error(`Release fetch failed: ${response.status}`);
    }
    
    return response.json();
  }

  /**
   * Get list of locally cached images
   */
  async getCachedImageList(): Promise<Array<{ id: string; path: string }>> {
    const response = await fetch(`${this.baseUrl}/image/list`, { cache: 'no-store' });
    
    if (!response.ok) {
      throw new Error(`Failed to load cached image list: ${response.status}`);
    }
    
    const json = await response.json();
    return json.images || json;
  }
}

// Export a default instance
export const discogsApi = new DiscogsApiClient();
