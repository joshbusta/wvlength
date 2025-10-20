import { NextResponse } from "next/server";

// Function to get albums from discogs api
export async function GET(req: Request) {
  // URL search params
  const { searchParams } = new URL(req.url);
  const q = searchParams.get("q") || "";
  const type = searchParams.get("type") || "search";
  const id = searchParams.get("id");

  const key = process.env.DISCOGS_CONSUMER_KEY;
  const secret = process.env.DISCOGS_CONSUMER_SECRET;

  let url: URL;
  let apiPath: string;

  // Determine the API endpoint based on the type parameter
  switch (type) {
    case "master":
      if (!id) {
        return NextResponse.json(
          { error: "Master ID is required for master requests" },
          { status: 400 }
        );
      }
      apiPath = `https://api.discogs.com/masters/${id}`;
      url = new URL(apiPath);
      break;
    
    case "release":
      if (!id) {
        return NextResponse.json(
          { error: "Release ID is required for release requests" },
          { status: 400 }
        );
      }
      apiPath = `https://api.discogs.com/releases/${id}`;
      url = new URL(apiPath);
      break;
    
    case "search":
    default:
      if (!q) {
        return NextResponse.json(
          { error: "Query parameter 'q' is required for search requests" },
          { status: 400 }
        );
      }
      apiPath = "https://api.discogs.com/database/search";
      url = new URL(apiPath);
      url.searchParams.set("q", q);
      url.searchParams.set("type", "master");
      url.searchParams.set("per_page", "5");
      break;
  }
  
  // Add credentials if available
  if (key && secret) {
    url.searchParams.set("key", key);
    url.searchParams.set("secret", secret);
  }

  // Result is a json object with the albums
  const res = await fetch(url.toString(), {
    headers: {
      "User-Agent": "wvlength/1.0.0",
      Accept: "application/json",
    },
    cache: "no-store", // ensures fresh API calls
  });

  // If the request is not ok, return an error
  if (!res.ok) {
    const errorMessage = res.status === 429 
      ? "Rate limit exceeded. Please try again later."
      : `Discogs API error: ${res.status}`;
    
    return NextResponse.json(
      { error: errorMessage },
      { status: res.status }
    );
  }

  // Return the data as a json object
  const data = await res.json();
  return NextResponse.json(data);
}
