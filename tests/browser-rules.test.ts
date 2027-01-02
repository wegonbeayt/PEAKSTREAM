import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { isCatalogId } from "../shared/content/contentMetadata";
import { withoutQuery } from "../src/shared/analytics";
import { clearSignInLeftovers } from "../src/shared/storage/browserStorage";

const root = join(import.meta.dirname, "..");
const vercel = JSON.parse(readFileSync(join(root, "vercel.json"), "utf8")) as {
  headers: Array<{ source: string; headers: Array<{ key: string; value: string }> }>;
};
const policy = vercel.headers[0]!.headers.find(({ key }) => key === "Content-Security-Policy")!;
const directive = (name: string) =>
  policy.value
    .split("; ")
    .find((part) => part.startsWith(`${name} `))
    ?.split(" ")
    .slice(1) ?? [];

describe("the content security policy", () => {
  it("runs scripts from this site only, and never inline", () => {
    expect(directive("script-src")).toEqual(["'self'"]);
    expect(directive("object-src")).toEqual(["'none'"]);
    expect(directive("frame-ancestors")).toEqual(["'none'"]);
    expect(policy.value).not.toMatch(/unsafe-eval|script-src[^;]*unsafe-inline|http:/);
  });

  it("names every service that the browser may contact", () => {
    for (const name of ["connect-src", "media-src", "font-src"])
      expect(directive(name), name).not.toContain("https:");
    for (const host of [
      "api.themoviedb.org",
      "graphql.anilist.co",
      "api.tenrai.org",
      "api.jikan.moe",
      "api.theintrodb.org",
      "dl.opensubtitles.org"
    ])
      expect(directive("connect-src")).toContain(`https://${host}`);
  });

  it("is the same on Cloudflare", () => {
    const headers = readFileSync(join(root, "public/_headers"), "utf8");
    expect(headers).toContain(`Content-Security-Policy: ${policy.value}\n`);
  });

  it("does not depend on inline scripts in the page", () => {
    const page = readFileSync(join(root, "index.html"), "utf8");
    const scripts = [...page.matchAll(/<script\b([^>]*)>/g)].map((match) => match[1]!);
    for (const attributes of scripts) expect(attributes).toMatch(/src="\/|ld\+json/);
    expect(page).not.toMatch(/\son\w+=/i);
  });
});

it("publishes no files that are not meant for visitors", () => {
  const files = readdirSync(join(root, "public"), { recursive: true, encoding: "utf8" });
  expect(files.filter((file) => /\.(env|pem|key|map|md|ts|sql|bak|log)$|^\./.test(file))).toEqual(
    []
  );
  expect(readdirSync(join(root, "api"))).toEqual(["anime.ts"]);
});

it("does not move an element in two ways in one style rule", () => {
  // The build merges both into one that no longer undoes the library's own position. That put the
  // settings window outside of the screen on phones.
  const rules = readFileSync(join(root, "src/index.css"), "utf8").match(/\{[^{}]*\}/g) ?? [];
  const both = rules.filter((rule) => /\btransform:/.test(rule) && /\btranslate:/.test(rule));
  expect(both).toEqual([]);
});

it("accepts only ids in addresses", () => {
  for (const id of ["27205", "tt1375666"]) expect(isCatalogId(id)).toBe(true);
  for (const id of ["../configuration", "1/../2", "1?x=1", "", "tt", "1 ", "tmdb:movie:1"])
    expect(isCatalogId(id), id).toBe(false);
});

it("keeps searches out of the visitor statistics", () => {
  const event = { type: "pageview" as const, url: "https://a.example/search?q=private#b" };
  expect(withoutQuery(event)).toEqual({ type: "pageview", url: "https://a.example/search" });
});

it("deletes what the former sign-in service stored and nothing else", () => {
  const storage: Record<string, string> = { __clerk_environment: "1", clerk_telemetry: "1" };
  storage["fishystream:library:guest-bookmark-ids"] = "[]";
  const keys = () => Object.keys(storage);
  vi.stubGlobal("localStorage", {
    get length() {
      return keys().length;
    },
    key: (index: number) => keys()[index] ?? null,
    removeItem: (key: string) => delete storage[key]
  });
  const written: string[] = [];
  vi.stubGlobal("window", { location: { hostname: "peakstream.example" } });
  vi.stubGlobal("document", {
    get cookie() {
      return "__clerk_db_jwt=token; __session=token; __client_uat=0; theme=dark";
    },
    set cookie(value: string) {
      written.push(value);
    }
  });
  clearSignInLeftovers();
  vi.unstubAllGlobals();
  expect(keys()).toEqual(["fishystream:library:guest-bookmark-ids"]);
  expect(written.every((cookie) => /Max-Age=0/.test(cookie))).toBe(true);
  expect(new Set(written.map((cookie) => cookie.split("=")[0]))).toEqual(
    new Set(["__clerk_db_jwt", "__session", "__client_uat"])
  );
});
