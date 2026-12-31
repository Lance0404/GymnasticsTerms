// Merge a coach review file (exported from the Coach Review page) into src/data/elements.json.
// Usage: npm run apply-review -- <review.json>   |   npm run apply-review -- --stdin
import { readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { format } from "prettier";
import { verifyVideo } from "./video-metadata.mjs";
import { validate } from "./validate-data.mjs";
const DATA_URL = new URL("../src/data/elements.json", import.meta.url);
const TEXT = ["zhTw", "en", "pronunciationHint", "notesZhTw", "notesEn"];
const ID = /^[\w-]{11}$/;
const nonempty = (s) => typeof s === "string" && s.trim().length > 0;
/** Returns { data, updated: [{id, changes}], skipped: [{id, reason}] }. Never mutates the input. */
export function applyReview(
  data,
  review,
  today = new Date().toISOString().slice(0, 10),
) {
  if (
    !review ||
    review.format !== "gymnastics-terms-review" ||
    review.version !== 1 ||
    !Array.isArray(review.edits)
  )
    throw Error("Not a gymnastics-terms review file");
  const out = structuredClone(data);
  const updated = [];
  const skipped = [];
  for (const edit of review.edits) {
    const term = out.find((t) => t.id === edit?.id);
    if (!term) {
      skipped.push({ id: String(edit?.id), reason: "unknown id" });
      continue;
    }
    const changes = [];
    for (const k of TEXT) {
      if (
        (nonempty(edit[k]) || (k === "pronunciationHint" && edit[k] === "")) &&
        edit[k].trim() !== (term[k] ?? "")
      ) {
        term[k] = edit[k].trim();
        changes.push(k);
      }
    }
    for (const key of ["aliases", "abbr"])
      if (Array.isArray(edit[key])) {
        const aliases = edit[key].filter(nonempty).map((a) => a.trim());
        if (JSON.stringify(aliases) !== JSON.stringify(term[key])) {
          term[key] = aliases;
          changes.push(key);
        }
      }
    if (
      ["verified", "draft"].includes(edit.reviewStatus) &&
      edit.reviewStatus !== term.reviewStatus
    ) {
      term.reviewStatus = edit.reviewStatus;
      changes.push("reviewStatus=" + edit.reviewStatus);
    }
    const clips = edit.clips ?? (edit.clip ? [edit.clip] : []);
    for (const c of [...clips].reverse()) {
      if (!ID.test(c.videoId ?? ""))
        skipped.push({ id: term.id, reason: "invalid videoId" });
      else if (
        term.clips[0]?.videoId !== c.videoId ||
        (term.clips[0]?.startSec ?? 0) !== (c.startSec ?? 0) ||
        term.clips[0]?.endSec !== c.endSec
      ) {
        term.clips = [
          {
            videoId: c.videoId,
            title: "Coach submitted clip",
            channel: "Coach submitted",
            ...(c.startSec !== undefined ? { startSec: c.startSec } : {}),
            ...(c.endSec !== undefined ? { endSec: c.endSec } : {}),
            checkedAt: today,
          },
          ...term.clips.filter((x) => x.videoId !== c.videoId),
        ];
        changes.push("clip=" + c.videoId);
      }
    }
    if (changes.length) updated.push({ id: term.id, changes });
  }
  validate(out);
  return { data: out, updated, skipped };
}
export async function resolveClips(result) {
  for (const { id, changes } of result.updated) {
    for (const field of changes.filter((key) => key.startsWith("clip="))) {
      const videoId = field.slice(5);
      const clip = result.data
        .find((term) => term.id === id)
        .clips.find((c) => c.videoId === videoId);
      if (clip) Object.assign(clip, await verifyVideo(videoId));
    }
  }
  validate(result.data);
}
export function summarize({ updated, skipped }) {
  const lines = [`${updated.length} term(s) updated`];
  for (const u of updated) lines.push(`  ✓ ${u.id}: ${u.changes.join(", ")}`);
  for (const s of skipped) lines.push(`  ! skipped ${s.id}: ${s.reason}`);
  return lines.join("\n");
}
async function main(args) {
  const useStdin = args.includes("--stdin");
  const file = args.find((a) => !a.startsWith("--"));
  if (!useStdin && !file) {
    console.error("Usage: npm run apply-review -- <review.json>  (or --stdin)");
    process.exit(2);
  }
  let text;
  if (useStdin) {
    const chunks = [];
    for await (const c of process.stdin) chunks.push(c);
    text = Buffer.concat(chunks).toString("utf8");
  } else text = readFileSync(file, "utf8");
  // Also accept a full LINE/Teams share message: take the JSON after the marker.
  const marker = text.search(/^--- .* ---\r?$/m);
  const body = text.trim().startsWith("{")
    ? text
    : text.slice(text.indexOf("{", marker));
  const review = JSON.parse(body);
  const data = JSON.parse(readFileSync(DATA_URL, "utf8"));
  const result = applyReview(data, review);
  await resolveClips(result);
  if (result.updated.length)
    writeFileSync(
      DATA_URL,
      await format(JSON.stringify(result.data), { parser: "json" }),
    );
  console.log(summarize(result));
  if (result.updated.length)
    console.log(
      '\nData validated. Next: git add src/data/elements.json && git commit -m "Apply coach review" && git push',
    );
  else console.log("Nothing to change.");
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  main(process.argv.slice(2)).catch((e) => {
    console.error("apply-review failed:", e.message);
    process.exit(1);
  });
