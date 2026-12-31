import { expect, test } from "vitest";
import { execFileSync } from "node:child_process";
import { applyReview, summarize } from "../scripts/apply-review.mjs";
import { data } from "../scripts/validate-data.mjs";
import { parseYouTubeUrl, parseSeconds, thumbUrl } from "./youtube";
import { applyEdit, buildReviewFile, buildShareText, minimize } from "./review";
import { baseTerms } from "./core";
const file = (edits: unknown[]) => ({
  format: "gymnastics-terms-review",
  version: 1,
  exportedAt: "2026-01-01T00:00:00Z",
  edits,
});
test.each([
  ["https://www.youtube.com/watch?v=dQw4w9WgXcQ", { videoId: "dQw4w9WgXcQ" }],
  [
    "https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=90s",
    { videoId: "dQw4w9WgXcQ", startSec: 90 },
  ],
  [
    "https://youtu.be/dQw4w9WgXcQ?t=1m30s",
    { videoId: "dQw4w9WgXcQ", startSec: 90 },
  ],
  [
    "https://youtu.be/dQw4w9WgXcQ?si=abc&t=12",
    { videoId: "dQw4w9WgXcQ", startSec: 12 },
  ],
  [
    "https://m.youtube.com/watch?v=dQw4w9WgXcQ&start=5&end=20",
    { videoId: "dQw4w9WgXcQ", startSec: 5, endSec: 20 },
  ],
  ["https://www.youtube.com/shorts/dQw4w9WgXcQ", { videoId: "dQw4w9WgXcQ" }],
  [
    "youtube.com/embed/dQw4w9WgXcQ?start=7",
    { videoId: "dQw4w9WgXcQ", startSec: 7 },
  ],
  ["  dQw4w9WgXcQ  ", { videoId: "dQw4w9WgXcQ" }],
])("parses %s", (url, expected) =>
  expect(parseYouTubeUrl(url)).toEqual(expected),
);
test.each([
  "",
  "hello",
  "https://vimeo.com/123",
  "https://www.youtube.com/watch?v=short",
  "https://www.youtube.com/",
])("rejects %j", (url) => expect(parseYouTubeUrl(url)).toBeNull());
test("time formats", () => {
  expect(parseSeconds("1h2m3s")).toBe(3723);
  expect(parseSeconds("1:30")).toBe(90);
  expect(parseSeconds("abc")).toBeUndefined();
  expect(parseYouTubeUrl("https://youtu.be/dQw4w9WgXcQ?t=30&end=10")).toEqual({
    videoId: "dQw4w9WgXcQ",
    startSec: 30,
  });
  expect(thumbUrl("dQw4w9WgXcQ", "mq")).toBe(
    "https://i.ytimg.com/vi/dQw4w9WgXcQ/mqdefault.jpg",
  );
});
test("every term has TC and EN notes", () => {
  for (const t of data) {
    expect(t.notesZhTw.trim()).not.toBe("");
    expect(t.notesEn.trim()).not.toBe("");
  }
});
test("apply-review merges edits without mutating input", () => {
  const id = data[0].id;
  const before = JSON.stringify(data);
  const r = applyReview(
    data,
    file([
      {
        id,
        zhTw: "新中文",
        notesEn: "New note",
        aliases: ["A", "B"],
        reviewStatus: "verified",
        clip: { videoId: "dQw4w9WgXcQ", startSec: 5 },
      },
      { id: "nope", zhTw: "x" },
    ]),
    "2026-02-02",
  );
  expect(JSON.stringify(data)).toBe(before);
  const t = r.data.find((x: { id: string }) => x.id === id);
  expect(t.zhTw).toBe("新中文");
  expect(t.notesEn).toBe("New note");
  expect(t.aliases).toEqual(["A", "B"]);
  expect(t.reviewStatus).toBe("verified");
  expect(t.clips[0]).toMatchObject({
    videoId: "dQw4w9WgXcQ",
    startSec: 5,
    checkedAt: "2026-02-02",
  });
  expect(r.updated).toHaveLength(1);
  expect(r.skipped).toEqual([{ id: "nope", reason: "unknown id" }]);
  expect(summarize(r)).toContain("1 term(s) updated");
});
test("apply-review rejects bad files and invalid results", () => {
  expect(() => applyReview(data, { edits: [] })).toThrow();
  expect(() =>
    applyReview(data, file([{ id: data[0].id, zhTw: "转体" }])),
  ).toThrow();
  expect(
    applyReview(data, file([{ id: data[0].id, zhTw: "  " }])).updated,
  ).toEqual([]);
});
test("apply-review CLI reads --stdin from a share message", () => {
  const msg =
    "【體操詞庫審核】\n• x\n\n--- 審核資料 ---\n" +
    JSON.stringify(file([{ id: "nope" }]));
  const out = execFileSync("node", ["scripts/apply-review.mjs", "--stdin"], {
    input: msg,
  }).toString();
  expect(out).toContain("0 term(s) updated");
});
test("local edits round-trip into a review file", () => {
  const base = baseTerms[0];
  expect(minimize(base, { zhTw: base.zhTw, notesEn: " changed " })).toEqual({
    notesEn: "changed",
  });
  const edited = applyEdit(base, {
    zhTw: "改",
    clip: { videoId: "dQw4w9WgXcQ" },
  });
  expect(edited.zhTw).toBe("改");
  expect(edited.clips[0].videoId).toBe("dQw4w9WgXcQ");
  const f = buildReviewFile({ [base.id]: { zhTw: "改" }, other: {} });
  expect(f.edits).toEqual([{ id: base.id, zhTw: "改" }]);
  expect(buildShareText({ [base.id]: { zhTw: "改" } })).toContain(
    '"format":"gymnastics-terms-review"',
  );
});
test("retiming the current video persists, merges once and keeps alternates", () => {
  const base = baseTerms[0];
  const clip = { videoId: base.clips[0].videoId, startSec: 4, endSec: 12 };
  const edit = minimize(base, { clip, pronunciationHint: "" });
  expect(edit.clip).toEqual(clip);
  const review = buildReviewFile({ [base.id]: edit });
  const merged = applyReview(data, review);
  expect(merged.data[0].clips[0]).toMatchObject(clip);
  expect(merged.data[0].clips.slice(1)).toEqual(base.clips.slice(1));
  expect(merged.data[0].pronunciationHint).toBe("");
  expect(applyReview(merged.data, review).updated).toEqual([]);
  expect(() =>
    applyReview(data, file([{ id: base.id, clip: { ...clip, endSec: 2 } }])),
  ).toThrow(/clip times/);
});
test("rejects simplified notes outside the legacy character list and unsupported versions", () => {
  expect(() =>
    applyReview(data, file([{ id: data[0].id, notesZhTw: "双腿并拢" }])),
  ).toThrow(/text/);
  expect(() => applyReview(data, { ...file([]), version: 2 })).toThrow();
});
