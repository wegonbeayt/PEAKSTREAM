import { execFileSync } from "node:child_process";
import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { createServer, type RequestListener, type Server } from "node:http";
import { createServer as createTlsServer } from "node:https";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { gzipSync } from "node:zlib";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { BlockedUrlError, createSafeFetch, type SafeFetchOptions } from "./safeFetch.ts";

const servers: Server[] = [];

async function listen(server: Server): Promise<number> {
  servers.push(server);
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  return (server.address() as AddressInfo).port;
}

const serve = (handler: RequestListener) => listen(createServer(handler));

/** Treats this computer as the public internet, so that tests can have an upstream. */
const localInternet: SafeFetchOptions = {
  ports: null,
  resolve: async () => [{ address: "127.0.0.1", family: 4 }],
  isPublicAddress: (address) => address === "127.0.0.1"
};

const resolvesTo =
  (...addresses: string[]): NonNullable<SafeFetchOptions["resolve"]> =>
  async () =>
    addresses.map((address) => ({ address, family: address.includes(":") ? 6 : 4 }));

afterEach(async () => {
  vi.useRealTimers();
  for (const server of servers.splice(0)) {
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
  }
});

describe("addresses that are refused", () => {
  const safeFetch = createSafeFetch();

  it.each([
    ["loopback", "http://127.0.0.1/"],
    ["the whole loopback range", "http://127.8.9.10/"],
    ["a decimal address", "http://2130706433/"],
    ["a hexadecimal address", "http://0x7f.1/"],
    ["an octal address", "http://0177.0.0.1/"],
    ["this host", "http://0.0.0.0/"],
    ["a private 10.x address", "http://10.0.0.1/"],
    ["a private 172.16.x address", "http://172.16.0.1/"],
    ["a private 192.168.x address", "http://192.168.1.1/"],
    ["carrier-grade NAT", "http://100.64.0.1/"],
    ["cloud metadata", "http://169.254.169.254/latest/meta-data/"],
    ["multicast", "http://224.0.0.1/"],
    ["a reserved address", "http://240.0.0.1/"],
    ["broadcast", "http://255.255.255.255/"],
    ["IPv6 loopback", "http://[::1]/"],
    ["an unspecified IPv6 address", "http://[::]/"],
    ["a unique local IPv6 address", "http://[fd00::1]/"],
    ["IPv6 cloud metadata", "http://[fd00:ec2::254]/"],
    ["a link-local IPv6 address", "http://[fe80::1]/"],
    ["IPv6 multicast", "http://[ff02::1]/"],
    ["IPv4 loopback inside IPv6", "http://[::ffff:127.0.0.1]/"],
    ["cloud metadata inside IPv6", "http://[::ffff:a9fe:a9fe]/"],
    ["IPv4 inside a NAT64 address", "http://[64:ff9b::7f00:1]/"],
    ["IPv4 inside a 6to4 address", "http://[2002:7f00:1::]/"]
  ])("refuses %s", async (_name, url) => {
    await expect(safeFetch(url)).rejects.toThrow(BlockedUrlError);
  });

  it.each([
    ["file", "file:///etc/passwd"],
    ["ftp", "ftp://example.com/"],
    ["gopher", "gopher://example.com/"],
    ["data", "data:text/plain,hello"],
    ["javascript", "javascript:alert(1)"],
    ["something that is not a URL", "not a url"]
  ])("refuses %s", async (_name, url) => {
    await expect(safeFetch(url)).rejects.toThrow(BlockedUrlError);
  });

  it.each([
    ["localhost", "http://localhost/"],
    ["localhost with a dot", "http://localhost./"],
    ["a name under localhost", "http://api.localhost/"],
    ["Google's metadata name", "http://metadata.google.internal/"],
    ["a printer", "http://printer.local/"],
    ["a name without a domain", "http://intranet/"],
    ["credentials", "https://user:pass@example.com/"],
    ["a user name alone", "https://user@example.com/"],
    ["the SSH port", "http://example.com:22/"],
    ["the Redis port", "http://example.com:6379/"]
  ])("refuses %s without looking it up", async (_name, url) => {
    const resolve = vi.fn(resolvesTo("93.184.215.14"));
    await expect(createSafeFetch({ resolve })(url)).rejects.toThrow(BlockedUrlError);
    expect(resolve).not.toHaveBeenCalled();
  });
});

describe("names", () => {
  it.each([
    ["a private address", ["10.0.0.5"]],
    ["cloud metadata", ["169.254.169.254"]],
    ["a public and a private address", ["93.184.215.14", "127.0.0.1"]],
    ["IPv6 loopback", ["::1"]],
    ["nothing", []]
  ])("refuses a name that resolves to %s", async (_name, addresses) => {
    const safeFetch = createSafeFetch({ resolve: resolvesTo(...addresses) });
    await expect(safeFetch("https://media.example.com/")).rejects.toThrow(BlockedUrlError);
  });

  it("connects to the address that it checked, so a second answer is never used", async () => {
    const port = await serve((request, response) => response.end(request.headers.host));
    const answers = ["127.0.0.1", "10.0.0.1"];
    const resolve = vi.fn(async () => [{ address: answers.shift() ?? "10.0.0.1", family: 4 }]);
    const safeFetch = createSafeFetch({ ...localInternet, resolve });

    const response = await safeFetch(`http://rebinding.example.com:${port}/`);
    expect(await response.text()).toBe(`rebinding.example.com:${port}`);
    expect(resolve).toHaveBeenCalledTimes(1);

    // The name now points inside. A new connection has to be refused.
    const other = await serve((_request, answer) => answer.end("inside"));
    await expect(safeFetch(`http://rebinding.example.com:${other}/`)).rejects.toThrow(
      BlockedUrlError
    );
  });
});

describe("redirects", () => {
  it.each([
    ["a private address", "http://10.0.0.1/"],
    ["cloud metadata", "http://169.254.169.254/latest/meta-data/"],
    ["localhost", "http://localhost/"],
    ["a file", "file:///etc/passwd"]
  ])("does not follow one to %s", async (_name, location) => {
    const port = await serve((_request, response) =>
      response.writeHead(302, { Location: location }).end()
    );
    await expect(
      createSafeFetch(localInternet)(`http://media.example.com:${port}/`)
    ).rejects.toThrow(BlockedUrlError);
  });

  it("follows one to a public address and reports where it ended", async () => {
    const port = await serve((request, response) =>
      request.url === "/end"
        ? response.end("found")
        : response.writeHead(302, { Location: "/end" }).end()
    );
    const response = await createSafeFetch(localInternet)(`http://media.example.com:${port}/`);
    expect(await response.text()).toBe("found");
    expect(response.url).toBe(`http://media.example.com:${port}/end`);
  });

  it("gives up on a loop", async () => {
    const port = await serve((_request, response) =>
      response.writeHead(302, { Location: "/" }).end()
    );
    await expect(
      createSafeFetch(localInternet)(`http://media.example.com:${port}/`)
    ).rejects.toThrow("too many times");
  });

  it("does not hand cookies to another site", async () => {
    const seen = vi.fn();
    const other = await serve((request, response) => {
      seen(request.headers.cookie, request.headers.authorization, request.headers.referer);
      response.end();
    });
    const port = await serve((_request, response) =>
      response.writeHead(302, { Location: `http://other.example.com:${other}/` }).end()
    );
    await createSafeFetch(localInternet)(`http://media.example.com:${port}/`, {
      headers: { Cookie: "session=1", Authorization: "Bearer 1", Referer: "https://a.example/" }
    });
    expect(seen).toHaveBeenCalledWith(undefined, undefined, "https://a.example/");
  });
});

describe("requests", () => {
  it("does not send headers that redirect a request or unlock metadata", async () => {
    let received: Record<string, unknown> = {};
    const port = await serve((request, response) => {
      received = request.headers;
      response.end();
    });
    await createSafeFetch(localInternet)(`http://media.example.com:${port}/`, {
      headers: {
        Host: "internal",
        "X-Forwarded-For": "127.0.0.1",
        "Metadata-Flavor": "Google",
        "X-aws-ec2-metadata-token": "1",
        "Transfer-Encoding": "chunked",
        Referer: "https://player.example/"
      }
    });
    expect(received).toMatchObject({
      host: `media.example.com:${port}`,
      referer: "https://player.example/"
    });
    for (const name of [
      "x-forwarded-for",
      "metadata-flavor",
      "x-aws-ec2-metadata-token",
      "transfer-encoding"
    ])
      expect(received).not.toHaveProperty(name);
  });

  it("refuses a header that tries to add another header", async () => {
    await expect(
      createSafeFetch(localInternet)("http://media.example.com/", {
        headers: { Referer: "https://a.example/\r\nX-Injected: 1" }
      })
    ).rejects.toThrow();
  });

  it("stops reading a body that is too large", async () => {
    const port = await serve((_request, response) => response.end("x".repeat(5000)));
    const response = await createSafeFetch(localInternet)(`http://media.example.com:${port}/`, {
      maxBytes: 1000
    });
    await expect(response.text()).rejects.toThrow("too large");
  });

  it("measures a compressed body after unpacking it", async () => {
    const bomb = gzipSync("x".repeat(1_000_000));
    const port = await serve((_request, response) =>
      response.writeHead(200, { "Content-Encoding": "gzip" }).end(bomb)
    );
    expect(bomb.length).toBeLessThan(10_000);
    const response = await createSafeFetch(localInternet)(`http://media.example.com:${port}/`, {
      maxBytes: 10_000
    });
    await expect(response.text()).rejects.toThrow("too large");
  });

  it("reads a compressed page", async () => {
    const port = await serve((_request, response) =>
      response.writeHead(200, { "Content-Encoding": "gzip" }).end(gzipSync("hello"))
    );
    const response = await createSafeFetch(localInternet)(`http://media.example.com:${port}/`);
    expect(await response.text()).toBe("hello");
  });

  it("gives up on a server that never answers", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    const asked = Promise.withResolvers<void>();
    const port = await serve(() => asked.resolve());
    const request = createSafeFetch(localInternet)(`http://media.example.com:${port}/`);
    const failure = expect(request).rejects.toThrow("too long to answer");
    await asked.promise;
    await vi.advanceTimersByTimeAsync(15_000);
    await failure;
  });

  it("gives up on a body that stalls", async () => {
    const port = await serve((_request, response) => void response.write("start"));
    const response = await createSafeFetch(localInternet)(`http://media.example.com:${port}/`);
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    const failure = expect(response.text()).rejects.toThrow("stopped sending");
    await vi.advanceTimersByTimeAsync(100);
    await new Promise((resolve) => setImmediate(resolve));
    await vi.advanceTimersByTimeAsync(20_000);
    await failure;
  });

  it("stops when the visitor leaves", async () => {
    const controller = new AbortController();
    const port = await serve(() => controller.abort());
    await expect(
      createSafeFetch(localInternet)(`http://media.example.com:${port}/`, {
        signal: controller.signal
      })
    ).rejects.toThrow();
  });
});

describe("certificates", () => {
  const folder = mkdtempSync(join(tmpdir(), "safe-fetch-"));
  let key = "";
  let cert = "";

  beforeAll(() => {
    execFileSync(
      "openssl",
      [
        ..."req -x509 -newkey rsa:2048 -nodes -days 1 -keyout key.pem -out cert.pem".split(" "),
        ...["-subj", "/CN=media.example.com", "-addext", "subjectAltName=DNS:media.example.com"]
      ],
      { cwd: folder, stdio: "ignore" }
    );
    key = readFileSync(join(folder, "key.pem"), "utf8");
    cert = readFileSync(join(folder, "cert.pem"), "utf8");
  });
  afterAll(() => rmSync(folder, { recursive: true }));

  const secure = () =>
    listen(createTlsServer({ key, cert }, (_request, response) => response.end("secure")));

  it("refuses one that nobody trusted has signed", async () => {
    const port = await secure();
    await expect(
      createSafeFetch(localInternet)(`https://media.example.com:${port}/`)
    ).rejects.toThrow(/self.signed/i);
  });

  it("refuses one that belongs to another site", async () => {
    const port = await secure();
    await expect(
      createSafeFetch({ ...localInternet, ca: cert })(`https://other.example.com:${port}/`)
    ).rejects.toThrow(/does not match/i);
  });

  it("accepts one that is valid", async () => {
    const port = await secure();
    const response = await createSafeFetch({ ...localInternet, ca: cert })(
      `https://media.example.com:${port}/`
    );
    expect(await response.text()).toBe("secure");
  });
});

describe("on Cloudflare", () => {
  const ask = vi.fn<typeof fetch>();
  beforeAll(() => {
    vi.stubGlobal("navigator", { userAgent: "Cloudflare-Workers" });
    vi.stubGlobal("fetch", ask);
  });
  afterAll(() => vi.unstubAllGlobals());

  it("refuses bare addresses and local names", async () => {
    for (const url of ["http://10.0.0.1/", "http://[fd00::1]/", "http://localhost/"])
      await expect(createSafeFetch()(url)).rejects.toThrow(BlockedUrlError);
    expect(ask).not.toHaveBeenCalled();
  });

  it("judges every redirect", async () => {
    ask.mockImplementation(
      async () => new Response(null, { status: 302, headers: { Location: "http://10.0.0.1/" } })
    );
    await expect(createSafeFetch()("https://media.example.com/")).rejects.toThrow(BlockedUrlError);
    expect(ask).toHaveBeenCalledTimes(1);
    expect(ask.mock.calls[0]![1]).toMatchObject({ redirect: "manual" });
  });
});

it("is the only way out of this package", () => {
  const source = join(import.meta.dirname, "..");
  const files = readdirSync(source, { recursive: true, encoding: "utf8" }).filter(
    (file) => file.endsWith(".ts") && !file.endsWith(".test.ts")
  );
  /** These ask fixed addresses, or are the guarded fetch itself. */
  const exempt = ["network/safeFetch.ts", "proxy/pagesHandler.ts"];
  for (const file of files) {
    const text = readFileSync(join(source, file), "utf8");
    expect(text, file).not.toMatch(/rejectUnauthorized|NODE_TLS_REJECT/);
    if (!exempt.includes(file)) expect(text, file).not.toMatch(/(?<![\w.])fetch\(/);
  }
});
