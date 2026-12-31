import { createHash } from "node:crypto";
import { execFile } from "node:child_process";
import {
  mkdirSync,
  readFileSync,
  renameSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { setTimeout as wait } from "node:timers/promises";
import terms from "../src/data/elements.json" with { type: "json" };
import { spokenText } from "./spoken-text.mjs";

const run = promisify(execFile);
const voice = "en-US-AndrewMultilingualNeural";
const dir = fileURLToPath(new URL("../public/audio/", import.meta.url));
mkdirSync(dir, { recursive: true });
const manifest = dir + "manifest.json";
const force = process.argv.includes("--force");
const previous = statSync(manifest, { throwIfNoEntry: false })
  ? JSON.parse(readFileSync(manifest, "utf8"))
  : {};
const entries = { ...previous.entries };
let generated = 0,
  failed = 0;
async function generate({ id, en }) {
  if (!/^[a-z0-9-]+$/.test(id)) throw Error("Invalid id " + id);
  const text = spokenText(en);
  const hash = createHash("sha256")
    .update(JSON.stringify([voice, text]))
    .digest("hex");
  const file = id + ".mp3";
  const path = dir + file;
  const temp = path + ".tmp";
  if (
    force ||
    previous.entries?.[id]?.hash !== hash ||
    !statSync(path, { throwIfNoEntry: false })?.size
  ) {
    for (let attempt = 0; ; attempt++) {
      try {
        await run(
          "uvx",
          [
            "--from",
            "edge-tts",
            "edge-tts",
            "--voice",
            voice,
            "--text",
            text,
            "--write-media",
            temp,
          ],
          { timeout: 60000 },
        );
        if (!statSync(temp).size) throw Error("Empty audio for " + id);
        renameSync(temp, path);
        console.log(++generated, id);
        break;
      } catch (error) {
        rmSync(temp, { force: true });
        if (attempt >= 5 || error.code === "ENOENT") throw error;
        console.warn("Retrying", id, attempt + 1);
        await wait(2000 * (attempt + 1));
      }
    }
  }
  const next = { file, hash, bytes: statSync(path).size, spokenText: text };
  if (force || JSON.stringify(entries[id]) !== JSON.stringify(next)) {
    entries[id] = next;
    saveManifest();
  }
}

// Keep completed clips reusable if the service disconnects mid-batch.
function saveManifest() {
  const ordered = Object.fromEntries(terms.map(({ id }) => [id, entries[id]]));
  writeFileSync(
    manifest + ".tmp",
    JSON.stringify(
      { voice, generatedAt: new Date().toISOString(), entries: ordered },
      null,
      2,
    ) + "\n",
  );
  renameSync(manifest + ".tmp", manifest);
}

const queue = [...terms];
async function worker() {
  while (queue.length) {
    const term = queue.shift();
    try {
      await generate(term);
    } catch (error) {
      if (error.code === "ENOENT") throw error;
      failed++;
      console.error(term.id, error.message);
      process.exitCode = 1;
    }
  }
}
await Promise.all(Array.from({ length: 4 }, worker));
if (Object.keys(entries).length !== terms.length) saveManifest();
console.log(
  `${generated} generated, ${terms.length - generated - failed} reused, ${failed} failed`,
);
