import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { format } from "prettier";
import { applyReview, resolveClips } from "./apply-review.mjs";
import { data } from "./validate-data.mjs";

const textKeys = [
  "en",
  "zhTw",
  "notesEn",
  "notesZhTw",
  "pronunciationHint",
  "submittedBy",
  "coachNote",
];
function checkSubmission(review) {
  if (
    !Array.isArray(review?.edits) ||
    !review.edits.length ||
    review.edits.length > 50 ||
    (review.coachName !== undefined && typeof review.coachName !== "string")
  )
    throw Error("invalid submission");
  const ids = new Set();
  for (const edit of review.edits) {
    if (!edit?.id || ids.has(edit.id)) throw Error("missing or duplicate id");
    ids.add(edit.id);
    let fields = 0;
    for (const [key, value] of Object.entries(edit)) {
      if (key === "id") continue;
      if (!["submittedBy", "coachNote"].includes(key)) fields++;
      if (
        textKeys.includes(key) &&
        typeof value === "string" &&
        (value.trim() ||
          ["pronunciationHint", "submittedBy", "coachNote"].includes(key))
      )
        continue;
      if (
        ["aliases", "abbr"].includes(key) &&
        Array.isArray(value) &&
        value.every((x) => typeof x === "string" && x.trim())
      )
        continue;
      if (key === "reviewStatus" && ["draft", "verified"].includes(value))
        continue;
      if (
        key === "clips" &&
        Array.isArray(value) &&
        value.length &&
        value.every(
          (c) =>
            typeof c?.videoId === "string" &&
            Object.keys(c).every((k) =>
              ["videoId", "startSec", "endSec"].includes(k),
            ),
        )
      )
        continue;
      throw Error("invalid field " + key);
    }
    if (!fields) throw Error("empty edit");
  }
}

function cell(v) {
  const s = String(v ?? "—").replace(/\s+/g, " ");
  return (s.length > 90 ? s.slice(0, 89) + "…" : s).replace(
    /[&<>|@\\`*_[\]~]/g,
    (c) => "&#" + c.charCodeAt(0) + ";",
  );
}
function display(key, value) {
  if (key === "clips")
    return value
      .map(
        (c) =>
          c.videoId +
          " (" +
          (c.startSec ?? 0) +
          "–" +
          (c.endSec ?? "end") +
          ")",
      )
      .join(", ");
  return Array.isArray(value) ? value.join(", ") : value;
}
export function markdown({ files, rows }) {
  const lines = [
    "## Coach corrections",
    "",
    "| ID | EN | 繁中 | Coach | Fields | Before → after |",
    "|---|---|---|---|---|---|",
  ];
  for (const row of rows) {
    const fields = Object.keys(row.changes);
    const summary = fields
      .map((k) => row.changes[k].map((v) => cell(display(k, v))).join(" → "))
      .join("<br>");
    lines.push(
      "| " +
        [row.id, row.en, row.zhTw, row.coach, fields.join(", ")]
          .map(cell)
          .join(" | ") +
        " | " +
        summary +
        " |",
    );
  }
  lines.push(
    "",
    "### Processed files",
    ...files.map((file) => "- `" + file + "`"),
  );
  return lines.join("\n") + "\n";
}

export async function syncInbox(dir, initial = data) {
  let current = initial;
  const rows = [];
  const files = readdirSync(dir)
    .filter((f) => f.endsWith(".json"))
    .sort();
  for (const file of files) {
    try {
      if (!/^[\w.-]+\.json$/.test(file)) throw Error("invalid filename");
      const review = JSON.parse(readFileSync(join(dir, file), "utf8"));
      checkSubmission(review);
      const result = applyReview(current, review);
      if (result.skipped.length) throw Error(JSON.stringify(result.skipped));
      await resolveClips(result);
      for (const { id } of result.updated) {
        const before = current.find((x) => x.id === id),
          after = result.data.find((x) => x.id === id);
        const edit = review.edits.find((x) => x.id === id);
        const changes = Object.fromEntries(
          Object.keys(after)
            .filter(
              (k) => JSON.stringify(before[k]) !== JSON.stringify(after[k]),
            )
            .map((k) => [k, [before[k] ?? null, after[k]]]),
        );
        rows.push({
          file,
          id,
          en: after.en,
          zhTw: after.zhTw,
          coach: review.coachName || edit.submittedBy || "—",
          changes,
        });
      }
      current = result.data;
    } catch (error) {
      throw Error(file + ": " + error.message);
    }
  }
  return { data: current, report: { files, rows } };
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const [dir, out = "."] = process.argv.slice(2);
  const result = await syncInbox(dir);
  writeFileSync(
    join(out, "report.json"),
    JSON.stringify(result.report, null, 2),
  );
  writeFileSync(join(out, "summary.md"), markdown(result.report));
  if (result.report.rows.length)
    writeFileSync(
      new URL("../src/data/elements.json", import.meta.url),
      await format(JSON.stringify(result.data), { parser: "json" }),
    );
}
