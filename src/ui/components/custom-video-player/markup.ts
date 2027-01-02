const ENTITIES: Readonly<Record<string, string>> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;"
};

/** The player writes names into the page as HTML, and most of them come from other services. */
export function escapeHtml(value: string | undefined): string {
  return (value ?? "").replace(/[&<>"']/g, (character) => ENTITIES[character] ?? character);
}

/**
 * Keeps plain formatting in subtitles and turns every other "<" into text. Looking for tags to
 * remove is not enough: the player closes an unfinished tag with its own markup.
 */
export function sanitizeSubtitleMarkup(subtitles: string): string {
  return subtitles
    .replace(
      /(?:&lt;|&#0*60;|&#x0*3c;)(\/?(?:b|i|u))(?:&gt;|&#0*62;|&#x0*3e;)/gi,
      (_tag, name: string) => `<${name}>`
    )
    .replace(
      /<(\/?)(b|i|u|ruby|rt)(?:[\s.][^<>]*)?>/gi,
      (_tag, slash: string, name: string) => `<${slash}${name.toLowerCase()}>`
    )
    .replace(/<(?!\/?(?:b|i|u|ruby|rt)>)/g, "&lt;");
}
