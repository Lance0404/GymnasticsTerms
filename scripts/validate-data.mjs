import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
export const data = JSON.parse(
  readFileSync(new URL("../src/data/elements.json", import.meta.url), "utf8"),
);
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
      notes,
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
      [en, zhTw, notes].every(nonempty) &&
        !/[后转腾体环杠跃摆撑]/.test(JSON.stringify(item)),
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
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  validate(data);
  console.log(data.length, "terms validated");
}
