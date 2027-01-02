import { describe, expect, it } from "vitest";
import { escapeHtml, sanitizeSubtitleMarkup } from "./markup";

/** Every place where a browser would start reading a tag. */
const tags = (html: string) => html.match(/<[a-z/!?][^\s>/]*>?/gi) ?? [];

describe("subtitles", () => {
  it("keeps plain formatting", () => {
    expect(sanitizeSubtitleMarkup("<i>Hi</i> <B>you</B>")).toBe("<i>Hi</i> <b>you</b>");
    expect(sanitizeSubtitleMarkup("&lt;i&gt;Hi&lt;/i&gt;")).toBe("<i>Hi</i>");
    expect(sanitizeSubtitleMarkup('<b class="x" onclick="alert(1)">a</b>')).toBe("<b>a</b>");
  });

  it("leaves the timing lines alone", () => {
    const cue = "WEBVTT\n\n00:00:01.000 --> 00:00:02.000\n1 < 2 > 0";
    expect(sanitizeSubtitleMarkup(cue)).toBe(cue.replace("1 <", "1 &lt;"));
  });

  it.each([
    "<script>alert(1)</script>",
    "<img src=x onerror=alert(1)>",
    "<svg/onload=alert(1)>",
    "<a\nhref=https://evil.example>",
    "<b/onclick=alert(1)>",
    "<custom-element onclick=alert(1)>",
    "<ruby/><iframe src=https://evil.example>",
    "<<script>script>alert(1)<</script>/script>",
    "<!-- -->",
    "<a href=https://evil.example style=position:fixed;inset:0 ",
    "<img src=x onerror=alert(1) "
  ])("turns %j into text", (payload) => {
    // The player puts each line inside its own element, which can finish an unfinished tag.
    const shown = `${sanitizeSubtitleMarkup(payload)}</div>`;
    expect(tags(shown)).toEqual(["</div>"]);
  });
});

it("turns names from other services into text", () => {
  expect(escapeHtml(`<img src=x onerror="a('b')">&`)).toBe(
    "&lt;img src=x onerror=&quot;a(&#39;b&#39;)&quot;&gt;&amp;"
  );
  expect(escapeHtml(undefined)).toBe("");
});
