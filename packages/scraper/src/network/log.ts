const MAX_LENGTH = 200;

/** Keeps the host of an address and drops the path and query, where signed tokens live. */
function redact(value: unknown): unknown {
  const text = value instanceof Error ? value.message : value;
  if (typeof text !== "string") return text;
  return text
    .replace(/https?:\/\/([^\s/?#"'<>]+)[^\s"'<>]*/gi, (_url, authority: string) =>
      authority.slice(authority.lastIndexOf("@") + 1)
    )
    .replace(/\p{Cc}+/gu, " ")
    .slice(0, MAX_LENGTH);
}

export type Log = (...values: unknown[]) => void;

export function createLog(name: string): Log {
  return (...values) => console.log(`[${name}]`, ...values.map(redact));
}
