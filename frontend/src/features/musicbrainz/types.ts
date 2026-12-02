// MusicBrainz Web Service v2 response shapes (fmt=json). Only the fields we read.

export interface MbArtistCredit {
    name: string;
    joinphrase?: string;
}

export interface MbReleaseGroup {
    id: string;
    title: string;
    "primary-type"?: string;
    "secondary-types"?: string[];
    "first-release-date"?: string;
    "artist-credit"?: MbArtistCredit[];
    genres?: { name: string; count: number }[];
    relations?: { type: string; url?: { resource: string } }[];
    releases?: { id: string; title: string; status?: string; date?: string }[];
}

/**
 * Release lookup with `inc=recordings`. `number` is the printed label ("A1" on
 * vinyl), `position` the 1-based order on the medium. `length` is in milliseconds.
 */
export interface MbRelease {
    id: string;
    media: {
        position: number;
        tracks: { number: string; position: number; title: string; length: number | null }[];
    }[];
}

export interface MbReleaseGroupSearchResponse {
    "release-groups": MbReleaseGroup[];
}

export interface MbReleaseSearchResponse {
    releases: { id: string; title: string; "release-group"?: { id: string; title: string } }[];
}
