import { describe, expect, it } from "vitest";
import { youtubeTrailers } from "./trailers.js";

const video = (key: string, name: string, type: string, size = 1080, official = true) => ({
  key,
  name,
  type,
  size,
  official,
  site: "YouTube"
});
const keys = (...results: ReturnType<typeof video>[]) =>
  youtubeTrailers({ results }).map(({ key }) => key);

describe("youtube trailers", () => {
  it("puts the main official trailer before newer adverts and special cuts", () => {
    expect(
      keys(
        video("home", "Watch at Home November 17", "Teaser"),
        video("countdown", "Official Countdown Trailer", "Trailer", 2160),
        video("new", "Official New Trailer", "Trailer", 2160),
        video("main", "Official Trailer", "Trailer", 2160)
      )
    ).toEqual(["main", "new", "countdown", "home"]);
  });

  it("prefers the sharper upload of equal trailers", () => {
    expect(
      keys(
        video("old", "Official Trailer", "Trailer", 720),
        video("hd", "Official Series Trailer", "Trailer", 1080)
      )
    ).toEqual(["hd", "old"]);
  });

  it("prefers a studio trailer to a fan upload", () => {
    expect(
      keys(
        video("fan", "35mm Theatrical Trailer #3", "Trailer", 2160, false),
        video("studio", "Trailer 4", "Trailer")
      )
    ).toEqual(["studio", "fan"]);
  });

  it("skips other sites and clip types", () => {
    expect(
      youtubeTrailers({
        results: [
          { ...video("vimeo", "Official Trailer", "Trailer"), site: "Vimeo" },
          video("clip", "Clip", "Clip")
        ]
      })
    ).toEqual([]);
  });
});
