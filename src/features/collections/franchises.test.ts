import { describe, expect, it } from "vitest";
import { makeContentId, type ContentType } from "@content/contentMetadata";
import { followOrder } from "./franchises";

const title = (id: number, type: ContentType = "movie") => ({ _id: makeContentId(type, id), type });
const seen = (id: number, completed = true, type: ContentType = "movie") => ({
  _id: makeContentId(type, id),
  completed
});
const films = [title(1), title(2), title(3), title(4)];

describe("followOrder", () => {
  it("starts at the beginning", () => {
    expect(followOrder(films, [])).toMatchObject({ next: 0, watched: 0 });
  });

  it("goes on after the last film watched, whatever was skipped before it", () => {
    expect(followOrder(films, [seen(3), seen(1)])).toEqual({
      next: 3,
      watched: 2,
      states: ["watched", undefined, "watched", undefined]
    });
  });

  it("offers a skipped film once the end is reached", () => {
    expect(followOrder(films, [seen(4), seen(3), seen(1)]).next).toBe(1);
  });

  it("offers what was started last before anything new", () => {
    expect(followOrder(films, [seen(99), seen(4, false), seen(2, false), seen(1)]).next).toBe(3);
  });

  it("never calls a series watched, because only its latest episode is known", () => {
    const order = [title(1, "tv"), title(2, "tv")];
    expect(followOrder(order, [seen(1, true, "tv")])).toMatchObject({
      next: 0,
      watched: 0,
      states: ["started", undefined]
    });
  });

  it("returns to the first title when everything is watched", () => {
    expect(
      followOrder(
        films,
        films.map(({ _id }) => ({ _id, completed: true }))
      ).next
    ).toBe(0);
  });
});
