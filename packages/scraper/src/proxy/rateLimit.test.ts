import { describe, expect, it } from "vitest";
import { BusyError, createGate, createRateLimiter, createStreamCounter } from "./rateLimit.ts";

describe("request limits", () => {
  it("turns a client away after its limit and lets it back in a minute later", () => {
    let time = 0;
    const limit = createRateLimiter(() => time);
    for (let request = 0; request < 30; request += 1)
      expect(limit("scrape", "198.51.100.1")).toBeNull();

    time = 15_000;
    const refused = limit("scrape", "198.51.100.1");
    expect(refused?.status).toBe(429);
    expect(refused?.headers.get("retry-after")).toBe("45");

    time = 60_000;
    expect(limit("scrape", "198.51.100.1")).toBeNull();
  });

  it("counts clients and kinds of request apart", () => {
    const limit = createRateLimiter();
    for (let request = 0; request < 31; request += 1) limit("scrape", "198.51.100.1");
    expect(limit("scrape", "198.51.100.1")).not.toBeNull();
    expect(limit("scrape", "198.51.100.2")).toBeNull();
    expect(limit("media", "198.51.100.1")).toBeNull();
  });

  it("counts a whole IPv6 block as one client", () => {
    const limit = createRateLimiter();
    for (let request = 0; request < 30; request += 1)
      limit("scrape", `2001:db8:1:2::${request.toString(16)}`);
    expect(limit("scrape", "2001:db8:1:2:ffff::1")).not.toBeNull();
    expect(limit("scrape", "2001:db8:1:3::1")).toBeNull();

    for (let request = 0; request < 30; request += 1) limit("scrape", `2001:db8::${request}`);
    expect(limit("scrape", "2001:db8::ffff")).not.toBeNull();
  });

  it("limits visitors without a known address together", () => {
    const limit = createRateLimiter();
    for (let request = 0; request < 30; request += 1) limit("scrape", undefined);
    expect(limit("scrape", undefined)).not.toBeNull();
  });
});

describe("work at the same time", () => {
  it("queues a few tasks and turns the rest away", async () => {
    const gate = createGate(2, 1);
    const release = Promise.withResolvers<void>();
    let running = 0;
    let most = 0;
    const task = async () => {
      running += 1;
      most = Math.max(most, running);
      await release.promise;
      running -= 1;
    };
    const accepted = [gate(task), gate(task), gate(task)];
    await expect(gate(task)).rejects.toThrow(BusyError);
    release.resolve();
    await Promise.all(accepted);
    expect(most).toBe(2);
    await expect(gate(async () => "free again")).resolves.toBe("free again");
  });

  it("frees the place of a task that fails", async () => {
    const gate = createGate(1, 0);
    await expect(gate(() => Promise.reject(new Error("failed")))).rejects.toThrow("failed");
    await expect(gate(async () => "ok")).resolves.toBe("ok");
  });

  it("limits open streams per client and in total", () => {
    const open = createStreamCounter(2, 3);
    const first = open("198.51.100.1");
    open("198.51.100.1");
    expect(() => open("198.51.100.1")).toThrow(BusyError);
    open("198.51.100.2");
    expect(() => open("198.51.100.3")).toThrow(BusyError);
    first();
    first();
    open("198.51.100.3");
    expect(() => open("198.51.100.4")).toThrow(BusyError);
  });
});
