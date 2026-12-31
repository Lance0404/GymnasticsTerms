import { afterEach, beforeEach, test, expect } from "vitest";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { syncInbox, markdown } from "../scripts/sync-review-inbox.mjs";
import { data } from "../scripts/validate-data.mjs";
let dir: string;
const id = data[0].id;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "inbox-"));
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));
function add(file: string, edit: object) {
  writeFileSync(
    join(dir, file),
    JSON.stringify({
      format: "gymnastics-terms-review",
      version: 1,
      coachName: "陳|教練",
      edits: [{ id, ...edit }],
    }),
  );
}
test("applies files in chronological order and summarizes each change", async () => {
  add("2026-02-02.json", { en: "Second", zhTw: "新名稱" });
  add("2026-02-01.json", { en: "First", abbr: ["ABC"] });
  const result = await syncInbox(dir);
  expect(result.data[0]).toMatchObject({ en: "Second", abbr: ["ABC"] });
  expect(result.report.files).toEqual(["2026-02-01.json", "2026-02-02.json"]);
  expect(result.report.rows[1].changes.en).toEqual(["First", "Second"]);
  const summary = markdown(result.report);
  for (const s of [
    id,
    "陳&#124;教練",
    "First → Second",
    "新名稱",
    "abbr",
    "2026-02-02.json",
  ])
    expect(summary).toContain(s);
});
test.each([
  { id: "unknown", en: "New" },
  { discipline: "MAG" },
  { aliases: 42 },
  { reviewStatus: "bad" },
  {},
])("rejects invalid edits %j", async (edit) => {
  add("1.json", { en: "First" });
  add("2.json", edit);
  await expect(syncInbox(dir)).rejects.toThrow("2.json");
  expect(data[0].en).not.toBe("First");
});
test("ignores placeholders and fails on broken JSON", async () => {
  writeFileSync(join(dir, ".gitkeep"), "");
  expect((await syncInbox(dir)).report.files).toEqual([]);
  writeFileSync(join(dir, "invalid.json"), "{");
  await expect(syncInbox(dir)).rejects.toThrow("invalid.json");
});
