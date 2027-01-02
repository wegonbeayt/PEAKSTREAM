import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { onRequest } from "../functions/api/[[path]]";

const upstream = vi.fn<typeof fetch>();
let visitor = 0;

function ask(path: string, init: RequestInit = {}, address = `192.0.2.${++visitor}`) {
  const headers = new Headers(init.headers);
  headers.set("cf-connecting-ip", address);
  return onRequest({
    request: new Request(`https://peakstream.example/api/${path}`, { ...init, headers }),
    env: {},
    params: { path: path.split("?")[0]!.split("/") }
  });
}

beforeEach(() => {
  upstream.mockImplementation(async () => Response.json({}));
  vi.stubGlobal("fetch", upstream);
});
afterEach(() => vi.unstubAllGlobals());

describe("the Cloudflare API", () => {
  it.each(["GET", "POST", "PUT", "PATCH", "DELETE"])(
    "has nothing that %s could change for another viewer",
    async (method) => {
      const headers = { "Content-Length": "0" };
      for (const path of ["action", "mutation", "admin", "users/1/bookmarks", "domains/seasons"])
        expect((await ask(path, { method, headers })).status, path).toBe(404);
      expect(upstream).not.toHaveBeenCalled();
    }
  );

  it("refuses a body that is large or of unknown size", async () => {
    for (const headers of [{ "Content-Length": "100000" }, {}] as HeadersInit[])
      expect((await ask("imdb", { method: "POST", headers, body: "{}" })).status).toBe(413);
    expect(upstream).not.toHaveBeenCalled();
  });

  it("limits requests that reach another service", async () => {
    const init = { method: "POST", headers: { "Content-Length": "2" }, body: "{}" };
    for (let request = 0; request < 120; request += 1)
      expect((await ask("imdb", init, "203.0.113.20")).status).toBe(200);
    expect((await ask("imdb", init, "203.0.113.20")).status).toBe(429);
  });

  it("does not walk through the pages of a search that it has not seen", async () => {
    upstream.mockImplementation(async () =>
      Response.json({
        nodes: [{ data: [{ items: 1, nextCursor: 2 }, [], "next"] }]
      })
    );
    await ask("anime?backend=miruro&page=1000000&q=new");
    expect(upstream.mock.calls.length).toBeLessThanOrEqual(20);
  });
});
