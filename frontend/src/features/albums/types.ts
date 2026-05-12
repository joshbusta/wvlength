/**
 * Album-related types
 */

export interface Album {
  name: string;
  artist: string;
}

export interface AlbumData {
  album: Album;
  masterId?: number;
  masterThumbnail?: string;
  fullSizeArtwork?: string;
}

export interface BillboardResponse {
  date: string;
  data: Album[];
}

