import app from "./index.ts";

const PROXY_SIGNING_SECRET = process.env.PROXY_SIGNING_SECRET ?? crypto.randomUUID();

// Only this computer may connect. The site's dev server passes its requests on to this one.
const server = Bun.serve({
  hostname: "127.0.0.1",
  port: 4000,
  idleTimeout: 120,
  fetch: (request) => app.fetch(request, { PROXY_SIGNING_SECRET, CLIENT_IP: "127.0.0.1" })
});

console.log(`scraper listening on ${server.url}`);
