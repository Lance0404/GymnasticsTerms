import { data, validate } from "./validate-data.mjs";
validate(data);
const key = process.env.YOUTUBE_API_KEY;
const clips = data.flatMap((x) => x.clips);
const ids = [...new Set(clips.map((c) => c.videoId))];
async function get(url) {
  for (let i = 0; i < 3; i++) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(12000) });
      if (res.ok) return await res.json();
      if (res.status < 500 && res.status !== 429)
        throw Error("HTTP " + res.status);
    } catch {
      if (i === 2) throw Error("Request failed");
    }
    await new Promise((resolve) => setTimeout(resolve, 1000 * (i + 1)));
  }
  throw Error("Server unavailable");
}
function issue(id, reason) {
  console.error(id, reason);
  process.exitCode = 1;
}
if (!key)
  console.log(
    "oEmbed only. Duration, privacy, embed policy and Taiwan restrictions require YOUTUBE_API_KEY.",
  );
for (let i = 0; i < ids.length; i += 50) {
  const batch = ids.slice(i, i + 50);
  if (!key) {
    for (const id of batch) {
      try {
        const meta = await get(
          "https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=" +
            id +
            "&format=json",
        );
        if (!meta.title || !meta.author_name) issue(id, "Missing metadata");
        else console.log(id, meta.title, meta.author_name);
      } catch {
        issue(id, "oEmbed unavailable");
      }
    }
    continue;
  }
  const query = new URLSearchParams({
    part: "status,contentDetails",
    id: batch.join(","),
    key,
  });
  const { items } = await get(
    "https://www.googleapis.com/youtube/v3/videos?" + query,
  );
  for (const id of batch) {
    const video = items.find((x) => x.id === id);
    if (!video) {
      issue(id, "Missing or private");
      continue;
    }
    const {
      status,
      contentDetails: { regionRestriction: r, duration },
    } = video;
    if (!status.embeddable) issue(id, "Embedding disabled");
    if (!["public", "unlisted"].includes(status.privacyStatus))
      issue(id, "Not viewable");
    if (r?.blocked?.includes("TW") || (r?.allowed && !r.allowed.includes("TW")))
      issue(id, "Unavailable in Taiwan");
    const [, d, h, m, s] =
      duration.match(/^P(?:(\d+)D)?T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/) ?? [];
    const length =
      (d || 0) * 86400 + (h || 0) * 3600 + (m || 0) * 60 + Number(s || 0);
    if (
      !length ||
      clips.some(
        (c) =>
          c.videoId === id &&
          ((c.startSec ?? 0) >= length || (c.endSec ?? 0) > length),
      )
    )
      issue(id, "Invalid duration or clip bounds");
    console.log(id, status.privacyStatus, duration);
  }
}
console.log(ids.length, "unique videos checked");
