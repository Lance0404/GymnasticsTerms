import { Converter } from "opencc-js";
import { readFileSync, statSync } from "node:fs";
import { pathToFileURL } from "node:url";
export const data = JSON.parse(
  readFileSync(new URL("../src/data/elements.json", import.meta.url), "utf8"),
);
// Keep valid Taiwanese spellings, transliterations and the rotation unit 周.
const traditional = Converter({ from: "cn", to: "tw" });
function isTraditional(text) {
  const normalized = text
    .replace(/里巴爾科/g, "Rybalko")
    .replace(/[台周]/g, "_");
  return traditional(normalized) === normalized;
}
export const SIMPLIFIED =
  /[后转腾体环杠跃摆撑个这说话们过还时对关开让经种发动无现实样车门问题习脚势续图点]/;
export function validate(entries) {
  const ids = new Set();
  const nonempty = (s) => typeof s === "string" && s.trim().length > 0;
  if (!Array.isArray(entries) || !entries.length) throw Error("Empty dataset");
  for (const item of entries) {
    const {
      id,
      discipline,
      apparatus,
      kind,
      en,
      zhTw,
      aliases,
      abbr,
      notesZhTw,
      notesEn,
      cop,
      reviewStatus,
      clips,
    } = item;
    function check(ok, key) {
      if (!ok) throw Error(`${id}: invalid ${key}`);
    }
    check(
      nonempty(id) && /^[a-z0-9-]+$/.test(id) && !ids.has(id),
      "or duplicate id",
    );
    ids.add(id);
    check(["MAG", "WAG", "BOTH"].includes(discipline), "discipline");
    check(
      "FX PH SR VT PB HB UB BB".split(" ").includes(apparatus),
      "apparatus",
    );
    check(["element", "drill", "combo"].includes(kind), "kind");
    check(["verified", "draft"].includes(reviewStatus), "status");
    check(
      [en, zhTw, notesZhTw, notesEn].every(nonempty) &&
        /\p{Script=Han}/u.test(notesZhTw) &&
        /[a-z]/i.test(notesEn) &&
        isTraditional(notesZhTw) &&
        isTraditional(zhTw) &&
        !SIMPLIFIED.test(JSON.stringify(item)),
      "text",
    );
    check(
      [aliases, abbr].every((a) => Array.isArray(a) && a.every(nonempty)),
      "aliases or abbreviations",
    );
    if (cop !== null) {
      check(
        cop?.edition === "2025-2028" &&
          ["seed-unverified", "verified"].includes(cop.source),
        "CoP",
      );
      check(
        (cop.code === undefined || nonempty(cop.code)) &&
          (cop.letter === undefined || /^[A-Z]$/.test(cop.letter)) &&
          (cop.group === undefined || Number.isInteger(cop.group)) &&
          (cop.value === undefined || Number.isFinite(cop.value)),
        "CoP fields",
      );
    }
    check(Array.isArray(clips), "clips");
    for (const { videoId, channel, startSec, endSec } of clips) {
      check(
        typeof videoId === "string" &&
          /^[\w-]{11}$/.test(videoId) &&
          nonempty(channel),
        "YouTube clip",
      );
      check(
        [startSec, endSec].every(
          (n) => n === undefined || (Number.isInteger(n) && n >= 0),
        ) &&
          (endSec === undefined || endSec > (startSec ?? 0)),
        "clip times",
      );
    }
  }
}
function validateAudio() {
  const dir = new URL("../public/audio/", import.meta.url);
  const { voice, generatedAt, entries } = JSON.parse(
    readFileSync(new URL("manifest.json", dir), "utf8"),
  );
  if (
    typeof voice !== "string" ||
    !voice.trim() ||
    !Number.isFinite(Date.parse(generatedAt)) ||
    !entries ||
    Array.isArray(entries) ||
    Object.keys(entries).length !== data.length
  )
    throw Error("Invalid audio manifest or entry count");
  for (const { id } of data) {
    const entry = entries[id];
    if (
      entry?.file !== id + ".mp3" ||
      !/^[a-f0-9]{64}$/.test(entry.hash) ||
      typeof entry.spokenText !== "string" ||
      !entry.spokenText.trim() ||
      !Number.isSafeInteger(entry.bytes) ||
      entry.bytes <= 0
    )
      throw Error("Invalid audio entry for " + id);
    const file = statSync(new URL(entry.file, dir));
    if (!file.isFile() || !file.size)
      throw Error("Empty or invalid MP3 for " + id);
  }
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  validate(data);
  validateAudio();
  console.log(data.length, "terms and audio clips validated");
}
