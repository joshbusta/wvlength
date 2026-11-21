// Spotify Web API response shapes. Only the fields we read.

export interface SpotifyImage {
    url: string;
    width: number | null;
    height: number | null;
}

/** Simplified album object, as returned by search. */
export interface SpotifyAlbum {
    id: string;
    name: string;
    album_type: string;
    release_date: string;
    artists: { id: string; name: string }[];
    images: SpotifyImage[];
    external_urls: { spotify: string };
}

/** Full album object (`GET /albums/{id}`). */
export interface SpotifyFullAlbum extends SpotifyAlbum {
    external_ids?: { upc?: string };
}

export interface SpotifySearchResponse {
    albums: { items: SpotifyAlbum[] };
}
