import { afterEach, describe, expect, it, vi } from "vitest";
import { createTMDBRequest } from "./request.js";

afterEach(() => vi.unstubAllGlobals());

function stubFetch(...responses: Response[]) {
  const fetcher = vi.fn(async () => responses.shift() ?? Response.json({ id: 1 }));
  vi.stubGlobal("fetch", fetcher);
  return fetcher;
}

describe("TMDB request sharing", () => {
  it("sends one request for repeated calls", async () => {
    const fetcher = stubFetch();
    const request = createTMDBRequest("key");
    await Promise.all([request("/movie/1", {}), request("/movie/1", {})]);
    await request("/movie/1", {});
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it("asks again after a failure", async () => {
    const fetcher = stubFetch(new Response("", { status: 500 }));
    const request = createTMDBRequest("key");
    await expect(request("/movie/2", {})).rejects.toThrow();
    await expect(request("/movie/2", {})).resolves.toEqual({ id: 1 });
    expect(fetcher).toHaveBeenCalledTimes(2);
  });

  it("lets one caller stop waiting without failing the others", async () => {
    stubFetch();
    const request = createTMDBRequest("key");
    const controller = new AbortController();
    const stopped = request("/movie/3", {}, controller.signal);
    const waiting = request("/movie/3", {});
    controller.abort();
    await expect(stopped).rejects.toMatchObject({ name: "AbortError" });
    await expect(waiting).resolves.toEqual({ id: 1 });
  });
});
