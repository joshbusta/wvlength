/**
 * Discogs API types
 */

export interface DiscogsSearchResult {
  id: number;
  title: string;
  type: string;
  uri: string;
  resource_url: string;
  year?: string;
  genre?: string[];
  style?: string[];
  main_release?: number;
  main_release_url?: string;
  versions_url?: string;
  num_for_sale?: number;
  lowest_price?: number;
  data_quality?: string;
  thumb?: string;
  cover_image?: string;
  images?: Array<{
    type: string;
    uri: string;
    resource_url: string;
    uri150: string;
    width: number;
    height: number;
  }>;
}

export interface DiscogsSearchResponse {
  pagination: {
    per_page: number;
    pages: number;
    page: number;
    items: number;
  };
  results: DiscogsSearchResult[];
}

export interface DiscogsMaster {
  id: number;
  main_release: number;
  most_recent_release: number;
  resource_url: string;
  uri: string;
  versions_url: string;
  main_release_url: string;
  most_recent_release_url: string;
  num_for_sale: number;
  lowest_price: number;
  images: Array<{
    type: string;
    uri: string;
    resource_url: string;
    uri150: string;
    width: number;
    height: number;
  }>;
  genres: string[];
  styles: string[];
  year: number;
  title: string;
  data_quality: string;
  artists: Array<{
    name: string;
    anv: string;
    join: string;
    role: string;
    tracks: string;
    id: number;
    resource_url: string;
  }>;
  tracklist: Array<{
    position: string;
    type_: string;
    title: string;
    duration: string;
  }>;
  videos: Array<{
    duration: number;
    description: string;
    embed: boolean;
    uri: string;
    title: string;
  }>;
}

export interface DiscogsRelease {
  id: number;
  status: string;
  year: number;
  resource_url: string;
  uri: string;
  artists: Array<{
    name: string;
    anv: string;
    join: string;
    role: string;
    tracks: string;
    id: number;
    resource_url: string;
  }>;
  artists_sort: string;
  labels: Array<{
    name: string;
    catno: string;
    entity_type: string;
    entity_type_name: string;
    id: number;
    resource_url: string;
  }>;
  series: unknown[];
  companies: Array<{
    name: string;
    catno: string;
    entity_type: string;
    entity_type_name: string;
    id: number;
    resource_url: string;
  }>;
  formats: Array<{
    name: string;
    qty: string;
    text: string;
    descriptions: string[];
  }>;
  data_quality: string;
  community: {
    want: number;
    have: number;
  };
  format_quantity: number;
  date_added: string;
  date_changed: string;
  num_for_sale: number;
  lowest_price: number;
  master_id: number;
  master_url: string;
  title: string;
  country: string;
  released: string;
  notes: string;
  released_formatted: string;
  identifiers: Array<{
    type: string;
    value: string;
  }>;
  genres: string[];
  styles: string[];
  images: Array<{
    type: string;
    uri: string;
    resource_url: string;
    uri150: string;
    width: number;
    height: number;
  }>;
  thumb: string;
  estimated_weight: number;
  blocked_from_sale: boolean;
  extraartists: Array<{
    name: string;
    anv: string;
    join: string;
    role: string;
    tracks: string;
    id: number;
    resource_url: string;
  }>;
  tracklist: Array<{
    position: string;
    type_: string;
    title: string;
    duration: string;
  }>;
  videos: Array<{
    duration: number;
    description: string;
    embed: boolean;
    uri: string;
    title: string;
  }>;
}

