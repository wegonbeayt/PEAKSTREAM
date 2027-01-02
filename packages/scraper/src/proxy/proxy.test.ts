import { createServer, type RequestListener, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterEach, describe, expect, it, vi } from "vitest";
import { STREAM_PROVIDERS } from "../../../providers/src/streaming/index.ts";
import app from "../index.ts";
import { isPlayerUrl } from "../providers/catalog.ts";
import type { StreamHeaders } from "../types.ts";
import { createProxySigner, type ProxyRoute } from "./signing.ts";

// The upstreams of these tests run on this computer. Every other address stays guarded.
vi.mock("../network/safeFetch.ts", async (original) => {
  const module = await original<typeof import("../network/safeFetch.ts")>();
  return {
    ...module,
    safeFetch: module.createSafeFetch({
      ports: null,
      resolve: async () => [{ address: "127.0.0.1", family: 4 }],
      isPublicAddress: (address) => address === "127.0.0.1"
    })
  };
});
vi.spyOn(console, "log").mockImplementation(() => undefined);

const SITE = "https://peakstream.example";
const SECRET = "test-secret-that-is-at-least-32-characters";
let visitor = 0;
/** Each test gets its own visitor, so that they do not use up each other's limits. */
const bindings = () => ({ PROXY_SIGNING_SECRET: SECRET, CLIENT_IP: `198.51.100.${++visitor}` });

const sign = (route: ProxyRoute, url: string, headers: StreamHeaders = {}, now?: number) =>
  createProxySigner(SECRET, now)(route, url, headers);
const get = (path: string, env: object = bindings(), init?: RequestInit) =>
  app.fetch(new Request(`${SITE}${path}`, init), env);

const servers: Server[] = [];
async function upstream(handler: RequestListener): Promise<string> {
  const server = createServer(handler);
  servers.push(server);
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  return `http://media.example.com:${(server.address() as AddressInfo).port}`;
}
afterEach(async () => {
  for (const server of servers.splice(0)) {
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
  }
});

describe("proxy links", () => {
  const routes: ProxyRoute[] = ["m3u8-proxy", "media-proxy", "ts-proxy", "subtitle-proxy"];

  it.each(routes)("%s refuses an address that the server did not sign", async (route) => {
    const handler = vi.fn<RequestListener>((_request, response) => void response.end());
    const url = encodeURIComponent(await upstream(handler));
    for (const query of [`url=${url}`, `url=${url}&signature=AAAA&expires=99999999999999`, ""])
      expect((await get(`/api/${route}?${query}`)).status).toBe(403);
    expect(handler).not.toHaveBeenCalled();
  });

  it("refuses a link that was changed", async () => {
    const link = await sign("media-proxy", "https://media.example.com/a.mp4", { Referer: "a" });
    const change = (name: string, value: string) => {
      const url = new URL(link, SITE);
      url.searchParams.set(name, value);
      return url.pathname + url.search;
    };
    for (const path of [
      change("url", "http://169.254.169.254/"),
      change("headers", '{"Metadata-Flavor":"Google"}'),
      change("expires", "99999999999999"),
      link.replace("media-proxy", "ts-proxy")
    ])
      expect((await get(path)).status, path).toBe(403);
  });

  it("refuses a link that is too old", async () => {
    const yesterday = Date.now() - 24 * 60 * 60 * 1000;
    const link = await sign("media-proxy", "https://media.example.com/a.mp4", {}, yesterday);
    expect((await get(link)).status).toBe(403);
  });

  it("stays off without a strong secret", async () => {
    const link = await sign("media-proxy", "https://media.example.com/a.mp4");
    for (const env of [{}, { PROXY_SIGNING_SECRET: "short" }])
      expect((await get(link, { ...env, CLIENT_IP: "198.51.100.250" })).status).toBe(503);
  });

  it("refuses an internal address even when it is signed", async () => {
    for (const url of ["http://169.254.169.254/latest/", "http://10.0.0.1/", "http://localhost/"]) {
      const response = await get(await sign("ts-proxy", url));
      expect(response.status, url).toBe(403);
      expect(await response.text()).not.toContain(url);
    }
  });
});

describe("proxied media", () => {
  it("plays a film and passes on the part that the player asked for", async () => {
    const origin = await upstream((request, response) => {
      expect(request.headers.referer).toBe("https://player.example/");
      response
        .writeHead(206, { "Content-Type": "video/mp4", "Content-Range": "bytes 5-9/10" })
        .end(request.headers.range);
    });
    const link = await sign("media-proxy", `${origin}/film.mp4`, {
      Referer: "https://player.example/"
    });
    const response = await get(link, bindings(), { headers: { Range: "bytes=5-9" } });
    expect(response.status).toBe(206);
    expect(response.headers.get("content-type")).toBe("video/mp4");
    expect(response.headers.get("content-range")).toBe("bytes 5-9/10");
    expect(await response.text()).toBe("bytes=5-9");
  });

  it("plays a stream from its playlist down to a segment", async () => {
    const origin = await upstream((request, response) => {
      if (request.url === "/master.m3u8")
        response.end("#EXTM3U\n#EXT-X-STREAM-INF:BANDWIDTH=1\nvideo/index.m3u8");
      else if (request.url === "/video/index.m3u8")
        response.end('#EXTM3U\n#EXT-X-KEY:METHOD=AES-128,URI="key.bin"\n#EXTINF:4,\nseg-1.ts');
      else response.writeHead(200, { "Content-Type": "video/mp2t" }).end(`bytes of ${request.url}`);
    });
    const env = bindings();
    const lastLine = async (path: string) =>
      (await (await get(path, env)).text()).split("\n").at(-1)!;

    const variant = await lastLine(await sign("m3u8-proxy", `${origin}/master.m3u8`));
    expect(variant).toMatch(/^\/api\/m3u8-proxy\?/);
    const playlist = await (await get(variant, env)).text();
    const key = playlist.match(/URI="([^"]+)"/)![1]!;
    expect(await (await get(key, env)).text()).toBe("bytes of /video/key.bin");

    const segment = await get(playlist.split("\n").at(-1)!, env);
    expect(segment.headers.get("content-type")).toBe("video/mp2t");
    expect(await segment.text()).toBe("bytes of /video/seg-1.ts");
  });

  it("does not let a playlist reach an internal address", async () => {
    const origin = await upstream((_request, response) =>
      response.end("#EXTM3U\n#EXTINF:4,\nhttp://169.254.169.254/latest/meta-data/")
    );
    const env = bindings();
    const playlist = await get(await sign("m3u8-proxy", `${origin}/list.m3u8`), env);
    const segment = (await playlist.text()).split("\n").at(-1)!;
    expect((await get(segment, env)).status).toBe(403);
  });

  it.each(["text/html", "image/svg+xml", "application/javascript", "text/html; charset=utf-8"])(
    "never serves %s as a page of this site",
    async (type) => {
      const origin = await upstream((_request, response) =>
        response.writeHead(200, { "Content-Type": type }).end("<script>alert(1)</script>")
      );
      for (const route of ["media-proxy", "ts-proxy", "subtitle-proxy"] as const) {
        const response = await get(await sign(route, `${origin}/a.vtt`));
        expect(response.headers.get("content-type")).toMatch(/^(application\/octet|text\/vtt)/);
        expect(response.headers.get("x-content-type-options")).toBe("nosniff");
        expect(response.headers.get("content-security-policy")).toContain("sandbox");
        await response.body?.cancel();
      }
    }
  );

  it("is closed to other websites", async () => {
    const origin = await upstream((_request, response) => response.end("video"));
    const headers = { Origin: "https://evil.example" };
    const media = await get(await sign("media-proxy", `${origin}/a.mp4`), bindings(), { headers });
    const scrape = await get("/api/scrape?url=x", bindings(), { headers });
    const preflight = await get("/api/scrape/auto", bindings(), {
      method: "OPTIONS",
      headers: { ...headers, "Access-Control-Request-Method": "POST" }
    });
    for (const response of [media, scrape, preflight])
      expect(response.headers.get("access-control-allow-origin")).toBeNull();
    expect(media.headers.get("cross-origin-resource-policy")).toBe("same-origin");
    await media.body?.cancel();
  });

  it("limits how many streams one visitor has open", async () => {
    const origin = await upstream((_request, response) => void response.write("start"));
    const env = bindings();
    const link = await sign("media-proxy", `${origin}/a.mp4`);
    const open = await Promise.all(Array.from({ length: 24 }, () => get(link, env)));
    expect(open.every(({ status }) => status === 200)).toBe(true);
    expect((await get(link, env)).status).toBe(503);

    await open[0]!.body!.cancel();
    const next = await get(link, env);
    expect(next.status).toBe(200);
    await Promise.all([next, ...open.slice(1)].map(({ body }) => body!.cancel()));
  });

  it("does not repeat what an upstream says when it fails", async () => {
    const origin = await upstream((_request, response) =>
      response.writeHead(500).end("stack trace with a password")
    );
    const response = await get(await sign("media-proxy", `${origin}/a.mp4?token=secret`));
    expect(response.status).toBe(502);
    expect(await response.text()).toBe("Upstream returned 500");
    const logged = JSON.stringify(vi.mocked(console.log).mock.calls);
    expect(logged).toContain("media.example.com");
    expect(logged).not.toMatch(/password|token=secret/);
  });
});

describe("the scraper", () => {
  it("knows every player that the site offers", () => {
    for (const provider of STREAM_PROVIDERS) {
      const urls = [
        provider.getMovieUrl("550"),
        provider.getTVUrl("1399", 1, 1),
        provider.getAnimeTVUrl?.("1", 1, 1, false),
        provider.getMalAnimeTVUrl?.("1", 1, 1, false)
      ];
      for (const url of urls) if (url) expect(isPlayerUrl(url), url).toBe(true);
    }
    expect(isPlayerUrl("https://ok.ru/videoembed/4084616465042")).toBe(true);
  });

  it.each([
    "http://127.0.0.1:9000/",
    "http://169.254.169.254/",
    "https://evil.example/",
    "https://vidnest.fun.evil.example/",
    "https://user:pass@vidnest.fun/movie/1",
    "https://vidnest.fun:8443/movie/1",
    "http://vidnest.fun/movie/1",
    "file:///etc/passwd",
    ""
  ])("does not visit %s", async (url) => {
    const query = encodeURIComponent(url);
    expect((await get(`/api/scrape?url=${query}`)).status).toBe(400);
    expect((await get(`/api/scrape/source?source=a&url=${query}`)).status).toBe(400);
  });

  const post = (body: string, env = bindings()) =>
    get("/api/scrape/auto", env, { method: "POST", body });

  it("checks the list of candidates", async () => {
    for (const body of ["", "{", "[]", '{"urls":[]}', '{"urls":[1]}'])
      expect((await post(body)).status, body).toBe(400);
    const tooMany = JSON.stringify({ urls: Array.from({ length: 51 }, () => "https://a.example") });
    expect((await post(tooMany)).status).toBe(400);
    expect((await post(JSON.stringify({ urls: ["https://evil.example/"] }))).status).toBe(404);
    expect((await post(JSON.stringify({ urls: ["x".repeat(70_000)] }))).status).toBe(413);
  });

  it("limits how often one visitor may ask", async () => {
    const env = bindings();
    const statuses = [];
    for (let request = 0; request < 31; request += 1)
      statuses.push((await get("/api/scrape?url=x", env)).status);
    expect(statuses.slice(0, 30).every((status) => status === 400)).toBe(true);
    expect(statuses[30]).toBe(429);
    expect((await get("/api/scrape?url=x")).status).toBe(400);
  });
});
