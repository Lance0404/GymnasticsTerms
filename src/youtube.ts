export interface ParsedYouTube {
  videoId: string;
  startSec?: number;
  endSec?: number;
}
const ID = /^[\w-]{11}$/;
/** "1h2m3s", "90s", "90" or "1:30" to whole seconds. */
export function parseSeconds(raw: string | null): number | undefined {
  if (!raw) return undefined;
  const v = raw.trim().toLowerCase();
  let n: number | undefined;
  if (/^\d+(\.\d+)?s?$/.test(v)) n = Math.floor(parseFloat(v));
  else if (/^(\d+h)?(\d+m)?(\d+s)?$/.test(v) && v) {
    const [, h, m, s] = v.match(/^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?$/)!;
    n = Number(h ?? 0) * 3600 + Number(m ?? 0) * 60 + Number(s ?? 0);
  } else if (/^\d+(:\d{1,2}){1,2}$/.test(v))
    n = v.split(":").reduce((a, b) => a * 60 + Number(b), 0);
  return n !== undefined && Number.isFinite(n) && n >= 0 ? n : undefined;
}
/**
 * Parses any normal YouTube link (watch, youtu.be, shorts, embed, live, mobile)
 * or a bare 11-character id. Returns null when no video id can be found.
 */
export function parseYouTubeUrl(input: string): ParsedYouTube | null {
  const text = input.trim();
  if (!text) return null;
  if (ID.test(text)) return { videoId: text };
  let url: URL;
  try {
    url = new URL(/^[a-z]+:\/\//i.test(text) ? text : "https://" + text);
  } catch {
    return null;
  }
  const host = url.hostname.replace(/^(www|m|music)\./, "");
  const parts = url.pathname.split("/").filter(Boolean);
  let videoId: string | undefined;
  if (host === "youtu.be") videoId = parts[0];
  else if (host === "youtube.com" || host === "youtube-nocookie.com") {
    if (url.pathname === "/watch")
      videoId = url.searchParams.get("v") ?? undefined;
    else if (["shorts", "embed", "live", "v"].includes(parts[0]))
      videoId = parts[1];
  }
  if (!videoId || !ID.test(videoId)) return null;
  const startSec = parseSeconds(
    url.searchParams.get("start") ??
      url.searchParams.get("t") ??
      new URLSearchParams(url.hash.slice(1)).get("t"),
  );
  let endSec = parseSeconds(url.searchParams.get("end"));
  if (endSec !== undefined && endSec <= (startSec ?? 0)) endSec = undefined;
  return {
    videoId,
    ...(startSec ? { startSec } : {}),
    ...(endSec ? { endSec } : {}),
  };
}
export const thumbUrl = (id: string, quality: "hq" | "mq" = "hq") =>
  `https://i.ytimg.com/vi/${id}/${quality}default.jpg`;
