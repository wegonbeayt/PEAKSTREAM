import { describe, expect, it } from "vitest";
import { fetchExternalRatings } from "./index.js";

const respondWith = (body: unknown) => async () => Response.json(body);

describe("fetchExternalRatings", () => {
  it("reads the IMDb, Metacritic, and Rotten Tomatoes scores", async () => {
    const urls: string[] = [];
    const scores = await fetchExternalRatings("tt0100758", "key", {
      fetcher: async (url) => {
        urls.push(url);
        return Response.json({
          Response: "True",
          Ratings: [
            { Source: "Internet Movie Database", Value: "7.8/10" },
            { Source: "Rotten Tomatoes", Value: "67%" },
            { Source: "Metacritic", Value: "63/100" }
          ]
        });
      }
    });

    expect(scores).toEqual({ imdb: 7.8, metacritic: 63, rottenTomatoes: 67 });
    expect(new URL(urls[0]!).searchParams.get("i")).toBe("tt0100758");
  });

  it("leaves out scores OMDb does not have", async () => {
    await expect(
      fetchExternalRatings("tt1", "key", { fetcher: respondWith({ Response: "True", Ratings: [] }) })
    ).resolves.toEqual({});
    await expect(
      fetchExternalRatings("tt1", "key", { fetcher: respondWith({ Response: "False" }) })
    ).resolves.toEqual({});
  });
});
