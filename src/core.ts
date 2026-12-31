import raw from "./data/elements.json";
export const apparatus = {
  FX: ["地板", "Floor Exercise"],
  PH: ["鞍馬", "Pommel Horse"],
  SR: ["吊環", "Still Rings"],
  VT: ["跳馬", "Vault"],
  PB: ["雙槓", "Parallel Bars"],
  HB: ["單槓", "Horizontal Bar"],
  UB: ["高低槓", "Uneven Bars"],
  BB: ["平衡木", "Balance Beam"],
};
export const kinds = {
  element: ["動作", "Element"],
  drill: ["練習", "Drill"],
  combo: ["組合", "Combo"],
};
export interface Clip {
  videoId: string;
  channel: string;
  title?: string;
  athlete?: string;
  checkedAt?: string;
  startSec?: number;
  endSec?: number;
}
export type Term = Omit<
  (typeof raw)[number],
  "clips" | "apparatus" | "kind" | "cop"
> & {
  apparatus: keyof typeof apparatus;
  kind: keyof typeof kinds;
  notesZhTw: string;
  notesEn: string;
  clips: Clip[];
  pronunciationHint?: string;
  cop: {
    edition: string;
    source: string;
    code?: string;
    group?: number;
    letter?: string;
    value?: number;
  } | null;
};
export const baseTerms = raw as Term[];
/** Live list: equals the shipped data plus any coach edits saved on this device. */
export const terms: Term[] = [...baseTerms];
export function replaceTerms(list: Term[]) {
  terms.splice(0, terms.length, ...list);
}
export const defaults = {
  query: "",
  discipline: "",
  app: "",
  kind: "",
  letter: "",
  status: "",
};
export type Filters = typeof defaults;
export function matches(t: Term, f: Filters) {
  const haystack = [t.en, t.zhTw, ...t.aliases, ...t.abbr, t.cop?.code]
    .join(" ")
    .toLowerCase();
  return (
    (!f.discipline ||
      t.discipline === "BOTH" ||
      f.discipline === t.discipline) &&
    (!f.app || f.app === t.apparatus) &&
    (!f.kind || f.kind === t.kind) &&
    (!f.letter || f.letter === t.cop?.letter) &&
    (!f.status || f.status === t.reviewStatus) &&
    f.query
      .trim()
      .toLowerCase()
      .split(/\s+/)
      .every((q) => haystack.includes(q))
  );
}
export type Progress = Record<string, { box: number; due: number }>;
export function schedule(
  previous: Progress[string] | undefined,
  correct: boolean,
  now = Date.now(),
) {
  const box = correct ? Math.min(5, (previous?.box ?? 0) + 1) : 0;
  return {
    box,
    due: now + [10 * 60000, ...[1, 3, 7, 14, 30].map((d) => d * 86400000)][box],
  };
}
export function parseProgress(s: string): Progress {
  const obj = JSON.parse(s);
  if (
    !obj ||
    typeof obj !== "object" ||
    Array.isArray(obj) ||
    Object.entries(obj as Progress).some(
      ([id, v]) =>
        !terms.some((t) => t.id === id) ||
        !v ||
        !Number.isInteger(v.box) ||
        v.box < 0 ||
        v.box > 5 ||
        !Number.isSafeInteger(v.due) ||
        v.due < 0,
    )
  )
    throw Error("Invalid progress");
  return obj;
}
export function embed(c: Clip, origin: string) {
  const u = new URL("https://www.youtube-nocookie.com/embed/" + c.videoId);
  u.search = new URLSearchParams({
    enablejsapi: "1",
    playsinline: "1",
    origin,
    start: String(c.startSec ?? 0),
    autoplay: "1",
    ...(c.endSec ? { end: String(c.endSec) } : {}),
  }).toString();
  return u.href;
}
export const watch = (c: Clip) =>
  "https://www.youtube.com/watch?v=" +
  c.videoId +
  "&t=" +
  (c.startSec ?? 0) +
  "s";
export const search = (en: string) =>
  "https://www.youtube.com/results?search_query=" +
  encodeURIComponent(en + " artistic gymnastics olympics");
export function shuffle<T>(list: T[]) {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}
