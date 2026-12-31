import { expect, test } from "vitest";
import { data, validate } from "../scripts/validate-data.mjs";
import {
  apparatus,
  defaults,
  matches,
  terms,
  parseProgress,
  schedule,
  embed,
  watch,
  search,
} from "./core";
test("catalog validates and covers all apparatus", () => {
  validate(data);
  expect(new Set(terms.map((t) => t.apparatus))).toEqual(
    new Set(Object.keys(apparatus)),
  );
});
test("rejects duplicate identifiers", () =>
  expect(() => validate([data[0], data[0]])).toThrow());
test.each([
  { zhTw: "转体" },
  { en: " " },
  { kind: "other" },
  { discipline: "X" },
  { apparatus: "TR" },
  { reviewStatus: "ok" },
  { clips: [{ videoId: "short", channel: "x" }] },
  { clips: [{ ...data[0].clips[0], startSec: 9, endSec: 8 }] },
])("reject malformed entry %o", (bad) =>
  expect(() => validate([{ ...data[0], ...bad }])).toThrow(),
);
test.each(["bHs", "後手翻", "flic-flac", "BACK handspring"])(
  "matches %s",
  (query) =>
    expect(
      terms.some(
        (t) =>
          t.en === "Back handspring" &&
          matches(t, { ...defaults, query, discipline: "WAG", app: "FX" }),
      ),
    ).toBe(true),
);
test("matches alternate spelling and code, combines filters", () => {
  const term = terms.find((x) => x.en === "Tkatchev" && x.apparatus === "HB")!;
  const f = {
    ...defaults,
    query: "Tkachev " + term.cop!.code,
    discipline: "MAG",
    app: "HB",
    kind: "element",
    status: "draft",
    letter: term.cop!.letter!,
  };
  expect(matches(term, f)).toBe(true);
  for (const [k, v] of Object.entries({
    app: "FX",
    discipline: "WAG",
    kind: "combo",
    letter: "Z",
    status: "verified",
  }))
    expect(matches(term, { ...f, [k]: v })).toBe(false);
});
test("Leitner advances, caps and resets on a miss", () => {
  let p = schedule(undefined, true, 0);
  expect(p).toEqual({ box: 1, due: 86400000 });
  for (let i = 0; i < 6; i++) p = schedule(p, true, 100);
  expect(p).toEqual({ box: 5, due: 100 + 30 * 86400000 });
  expect(schedule(p, false, 100)).toEqual({ box: 0, due: 600100 });
});
test("rejects corrupted backups", () => {
  const p = { [terms[0].id]: schedule(undefined, true) };
  expect(parseProgress(JSON.stringify(p))).toEqual(p);
  expect(() =>
    parseProgress(JSON.stringify({ [terms[0].id]: { box: 7, due: 1 } })),
  ).toThrow();
});
test("privacy-enhanced iframe, replay bounds and timestamp fallback", () => {
  const c = { ...terms[0].clips[0], startSec: 12, endSec: 18 };
  const url = new URL(embed(c, "https://example.com"));
  expect(url.origin + url.pathname).toBe(
    "https://www.youtube-nocookie.com/embed/" + c.videoId,
  );
  expect(Object.fromEntries(url.searchParams)).toMatchObject({
    enablejsapi: "1",
    playsinline: "1",
    origin: "https://example.com",
    start: "12",
    end: "18",
  });
  expect(watch(c)).toContain(c.videoId + "&t=12s");
  expect(new URL(search("A & B")).searchParams.get("search_query")).toBe(
    "A & B artistic gymnastics olympics",
  );
});
