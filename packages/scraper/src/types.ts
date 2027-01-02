export type MediaType = "hls" | "file";

export type StreamHeaders = Record<string, string>;

export type Stream = {
  url: string;
  mediaType: MediaType;
  headers: StreamHeaders;
  name?: string;
  sourceKey?: string;
  tracks?: unknown;
  intro?: unknown;
  outro?: unknown;
};

export type StreamSourceOption = {
  key: string;
  name: string;
};

/** What the server around this package has to pass to `app.fetch`. */
export type ScrapeBindings = {
  /** At least 32 random characters. The media proxies stay off without it. */
  PROXY_SIGNING_SECRET?: string;
  /** The visitor's address as the host reports it, never as the visitor's own headers do. */
  CLIENT_IP?: string;
};
