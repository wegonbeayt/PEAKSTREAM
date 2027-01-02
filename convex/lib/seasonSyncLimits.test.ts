import { describe, expect, it } from "vitest";
import { isSeasonFresh, spendSyncAllowance } from "./seasonSyncLimits";

const MINUTE = 60 * 1000;

function spendRepeatedly(isGuest: boolean, attempts: number) {
  let usage: { lastUsedAt: number; count?: number } | null = null;
  let allowed = 0;
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    const next = spendSyncAllowance(usage, isGuest, attempt);
    if (!next) continue;
    usage = next;
    allowed += 1;
  }
  return allowed;
}

describe("season sync limits", () => {
  it("stops repeated calls once the allowance is used", () => {
    expect(spendRepeatedly(true, 1000)).toBe(60);
    expect(spendRepeatedly(false, 1000)).toBe(30);
  });

  it("allows syncs again in the next window", () => {
    const used = { lastUsedAt: 0, count: 60 };
    expect(spendSyncAllowance(used, true, 9 * MINUTE)).toBeNull();
    expect(spendSyncAllowance(used, true, 10 * MINUTE)).toEqual({
      lastUsedAt: 10 * MINUTE,
      count: 1
    });
  });

  it("does not sync the same season twice within an hour", () => {
    expect(isSeasonFresh(null, 0)).toBe(false);
    expect(isSeasonFresh({ lastUsedAt: 0 }, 59 * MINUTE)).toBe(true);
    expect(isSeasonFresh({ lastUsedAt: 0 }, 60 * MINUTE)).toBe(false);
  });
});
