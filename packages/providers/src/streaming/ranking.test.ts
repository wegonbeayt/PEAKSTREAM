import { describe, expect, it } from "vitest";
import { rankSources } from "./ranking.js";
import type { ProviderKey, StreamSource } from "./types.js";

const HOUR = 60 * 60 * 1000;
const NOW = 100 * HOUR;

const source = (key: ProviderKey): StreamSource => ({
  key,
  name: key,
  url: `https://${key}.example`,
  server: { id: "default", label: "Default" }
});
const sources = [source("vidy"), source("vidrock"), source("cinesrc")];
const order = (history: Parameters<typeof rankSources>[1]) =>
  rankSources(sources, history, NOW).map(({ key }) => key);

describe("server ranking", () => {
  it("keeps the catalog order without history", () => {
    expect(order({})).toEqual(["vidy", "vidrock", "cinesrc"]);
  });

  it("puts the most played server first", () => {
    expect(
      order({
        vidrock: { plays: 2, playedAt: NOW - HOUR, failedAt: 0 },
        cinesrc: { plays: 5, playedAt: NOW - HOUR, failedAt: 0 }
      })
    ).toEqual(["cinesrc", "vidrock", "vidy"]);
  });

  it("moves a recent failure last until it plays again or the cooldown ends", () => {
    expect(order({ vidy: { plays: 9, playedAt: NOW - 2 * HOUR, failedAt: NOW - HOUR } })).toEqual([
      "vidrock",
      "cinesrc",
      "vidy"
    ]);
    expect(order({ vidy: { plays: 9, playedAt: NOW, failedAt: NOW - HOUR } })[0]).toBe("vidy");
    expect(order({ vidy: { plays: 0, playedAt: 0, failedAt: NOW - 7 * HOUR } })[0]).toBe("vidy");
  });
});
