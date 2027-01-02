import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  ANIME_GENRES,
  JIKAN_ANIME_GENRES,
  KITSU_ANIME_GENRES
} from "../src/shared/config/mediaGenres";
import { GET } from "../api/anime";

const SITE = "https://peakstream.example/api/anime";
const upstream = vi.fn<typeof fetch>();
let visitor = 0;

const ask = (query: string, address = `198.51.100.${++visitor}`) =>
  GET(new Request(`${SITE}${query}`, { headers: { "x-real-ip": address } }));

beforeEach(() => {
  upstream.mockImplementation(async () => Response.json({ data: [], meta: { count: 0 } }));
  vi.stubGlobal("fetch", upstream);
});
afterEach(() => vi.unstubAllGlobals());

describe("the anime catalog", () => {
  it("answers the request that the site makes", async () => {
    const response = await ask("?media=tv&page=1&sort=popular");
    expect(response.status).toBe(200);
    expect(response.headers.get("vercel-cdn-cache-control")).toContain("s-maxage");
    expect(upstream.mock.calls.every(([, init]) => init?.signal instanceof AbortSignal)).toBe(true);
  });

  it.each([
    ["an unknown name", "?media=tv&page=1&sort=popular&zz=1"],
    ["another order", "?page=1&media=tv&sort=popular"],
    ["a repeated name", "?media=tv&page=1&sort=popular&media=tv"],
    ["a value that is not offered", "?media=tv&page=1&sort=popular&backend=miruro"]
  ])("sends %s to the cached answer without any work", async (_name, query) => {
    const response = await ask(query);
    expect(response.status).toBe(308);
    expect(response.headers.get("location")).toBe("/api/anime?media=tv&page=1&sort=popular");
    expect(upstream).not.toHaveBeenCalled();
  });

  it("accepts the spelling that the host gives a query", async () => {
    for (const title of ["K-On!%20%26%20friends%20~%20(TV)", "Journey's%20End", "100%25%20a%2Bb"])
      expect((await ask(`?media=all&page=1&sort=popular&q=${title}`)).status, title).toBe(200);
  });

  it("drops values that are out of range", async () => {
    const response = await ask(`?media=tv&page=100000&sort=popular&q=${"x".repeat(101)}`);
    expect(response.headers.get("location")).toBe("/api/anime?media=tv&sort=popular");
  });

  it("accepts every genre and any title that the site can send", async () => {
    const genres = [...ANIME_GENRES, ...KITSU_ANIME_GENRES, ...JIKAN_ANIME_GENRES];
    for (const { slug } of genres) {
      const query = new URLSearchParams({ media: "all", page: "2", sort: "newest", genre: slug });
      expect((await ask(`?${query}`)).status, slug).toBe(200);
    }
    for (const title of [
      "Re:Zero",
      "進撃の巨人",
      "K-On! & friends",
      "100% Girlfriend",
      "Pokémon ~"
    ]) {
      const query = new URLSearchParams({ media: "all", page: "1", sort: "popular", q: title });
      expect((await ask(`?${query}`)).status, title).toBe(200);
    }
  });

  it("limits how many uncached answers one visitor may ask for", async () => {
    for (let page = 1; page <= 60; page += 1)
      expect((await ask(`?media=tv&page=${page}&sort=popular`, "203.0.113.9")).status).toBe(200);
    const refused = await ask("?media=tv&page=61&sort=popular", "203.0.113.9");
    expect(refused.status).toBe(429);
    expect(refused.headers.get("cache-control")).toBe("no-store");
    expect((await ask("?media=tv&page=61&sort=popular", "203.0.113.10")).status).toBe(200);
  });

  it("does not repeat or log what an upstream says when it fails", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
    upstream.mockImplementation(async () => new Response("api_key=abc", { status: 500 }));
    const response = await ask("?media=tv&page=1&sort=popular");
    expect(response.status).toBe(502);
    expect(await response.text()).not.toContain("api_key");
    expect(JSON.stringify(log.mock.calls)).not.toContain("api_key");
  });
});
