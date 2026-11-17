import { NextResponse } from "next/server";
import { env } from "@/config/env";
import { z } from "zod";

// Validation schemas
const searchSchema = z.object({
  type: z.literal("search"),
  q: z.string().min(1, "Query parameter is required and must not be empty")
});

const masterSchema = z.object({
  type: z.literal("master"),
  id: z.string().regex(/^\d+$/, "Master ID must be a valid number")
});

const releaseSchema = z.object({
  type: z.literal("release"),
  id: z.string().regex(/^\d+$/, "Release ID must be a valid number")
});

// Combined schema with discriminated union
const requestSchema = z.discriminatedUnion("type", [
  searchSchema,
  masterSchema,
  releaseSchema
]);

// Function to get albums from discogs api
export async function GET(req: Request) {
  // URL search params
  const { searchParams } = new URL(req.url);
  const type = searchParams.get("type") || "search";
  const q = searchParams.get("q") || "";
  const id = searchParams.get("id") || "";
  
  // Validate request parameters
  const validationResult = requestSchema.safeParse({
    type,
    q: type === "search" ? q : undefined,
    id: type === "master" || type === "release" ? id : undefined
  });
  
  if (!validationResult.success) {
    const errors = validationResult.error.issues.map(issue => ({
      field: issue.path.join('.'),
      message: issue.message
    }));
    
    return NextResponse.json(
      { 
        error: "Validation failed",
        details: errors
      },
      { status: 400 }
    );
  }

  // Get validated data
  const validatedData = validationResult.data;
  
  const key = env.discogs.consumerKey;
  const secret = env.discogs.consumerSecret;

  let url: URL;
  let apiPath: string;

  // Determine the API endpoint based on the validated type
  switch (validatedData.type) {
    case "master":
      apiPath = `https://api.discogs.com/masters/${validatedData.id}`;
      url = new URL(apiPath);
      break;
    
    case "release":
      apiPath = `https://api.discogs.com/releases/${validatedData.id}`;
      url = new URL(apiPath);
      break;
    
    case "search":
      apiPath = "https://api.discogs.com/database/search";
      url = new URL(apiPath);
      url.searchParams.set("q", validatedData.q);
      url.searchParams.set("type", "master");
      url.searchParams.set("per_page", "10");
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

  // Return the data as a json object with cache headers
  const data = await res.json();
  return NextResponse.json(data, {
    headers: {
      'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=86400',
    },
  });
}
