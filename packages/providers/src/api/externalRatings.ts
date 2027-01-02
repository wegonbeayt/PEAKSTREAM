import { fetchExternalRatings } from "../metadata/omdb/index.js";

export type { ExternalRatings } from "../metadata/omdb/index.js";

export async function handleExternalRatingsRequest(
  request: Request,
  env: { OMDB_API_KEY?: string }
): Promise<Response> {
  if (request.method !== "GET") {
    return Response.json(
      { message: "Method Not Allowed" },
      { status: 405, headers: { Allow: "GET" } }
    );
  }
  const imdbId = new URL(request.url).searchParams.get("imdbId");
  if (!imdbId || !/^tt\d{1,12}$/.test(imdbId)) {
    return Response.json({ message: "An IMDb ID is required." }, { status: 400 });
  }
  const apiKey = env.OMDB_API_KEY?.trim();
  if (!apiKey) return Response.json({ message: "OMDB_API_KEY is not configured" }, { status: 503 });

  try {
    return Response.json(await fetchExternalRatings(imdbId, apiKey, { signal: request.signal }), {
      headers: { "Cache-Control": "public, max-age=86400" }
    });
  } catch {
    return Response.json({ message: "Ratings are unavailable" }, { status: 502 });
  }
}
