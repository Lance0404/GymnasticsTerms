import { useSyncExternalStore } from "react";
import { baseTerms, replaceTerms, type Clip, type Term } from "./core";
export const REVIEW_FORMAT = "gymnastics-terms-review";
export const STORAGE_KEY = "gymnastics-terms-coach-edits-v1";
export const TEXT_FIELDS = [
  "zhTw",
  "en",
  "pronunciationHint",
  "notesZhTw",
  "notesEn",
] as const;
export interface ReviewEdit {
  zhTw?: string;
  en?: string;
  aliases?: string[];
  pronunciationHint?: string;
  notesZhTw?: string;
  notesEn?: string;
  reviewStatus?: "verified" | "draft";
  clip?: { videoId: string; startSec?: number; endSec?: number };
}
export type Edits = Record<string, ReviewEdit>;
export interface ReviewFile {
  format: typeof REVIEW_FORMAT;
  version: 1;
  exportedAt: string;
  edits: ({ id: string } & ReviewEdit)[];
}
const same = (a: unknown, b: unknown) =>
  JSON.stringify(a) === JSON.stringify(b);
export function coachClip(c: NonNullable<ReviewEdit["clip"]>): Clip {
  return {
    videoId: c.videoId,
    channel: "教練提供 / Coach submitted",
    ...(c.startSec ? { startSec: c.startSec } : {}),
    ...(c.endSec ? { endSec: c.endSec } : {}),
  };
}
/** Applies one edit on top of a base term. Pure. */
export function applyEdit(base: Term, e: ReviewEdit | undefined): Term {
  if (!e) return base;
  const t: Term = { ...base };
  for (const k of TEXT_FIELDS)
    if (e[k] !== undefined) (t as Record<string, unknown>)[k] = e[k];
  if (e.aliases) t.aliases = e.aliases;
  if (e.reviewStatus) t.reviewStatus = e.reviewStatus;
  if (e.clip)
    t.clips = [
      coachClip(e.clip),
      ...base.clips.filter((c) => c.videoId !== e.clip!.videoId),
    ];
  return t;
}
export const applyEdits = (base: Term[], edits: Edits) =>
  base.map((t) => applyEdit(t, edits[t.id]));
/** Drops any field that equals the shipped value, so only real changes are kept. */
export function minimize(base: Term, e: ReviewEdit): ReviewEdit {
  const out: ReviewEdit = {};
  for (const k of TEXT_FIELDS) {
    const v = e[k]?.trim();
    if (
      v !== undefined &&
      (v || k === "pronunciationHint") &&
      v !== (base[k] ?? "")
    )
      out[k] = v;
  }
  if (e.aliases && !same(e.aliases, base.aliases)) out.aliases = e.aliases;
  if (e.reviewStatus && e.reviewStatus !== base.reviewStatus)
    out.reviewStatus = e.reviewStatus;
  const first = base.clips[0];
  if (
    e.clip &&
    (first?.videoId !== e.clip.videoId ||
      (first.startSec ?? 0) !== (e.clip.startSec ?? 0) ||
      first.endSec !== e.clip.endSec)
  )
    out.clip = e.clip;
  return out;
}
export function buildReviewFile(edits: Edits, now = new Date()): ReviewFile {
  return {
    format: REVIEW_FORMAT,
    version: 1,
    exportedAt: now.toISOString(),
    edits: Object.entries(edits)
      .filter(([, e]) => Object.keys(e).length)
      .map(([id, e]) => ({ id, ...e })),
  };
}
export const reviewFileName = (now = new Date()) =>
  `gymnastics-terms-review-${new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10)}.json`;
/** Readable LINE / Teams message plus the compact payload an admin can apply. */
export function buildShareText(edits: Edits, base: Term[] = baseTerms) {
  const file = buildReviewFile(edits);
  const lines = file.edits.map((e) => {
    const b = base.find((t) => t.id === e.id);
    const parts = [
      e.zhTw && "中文：" + e.zhTw,
      e.en && "EN：" + e.en,
      e.reviewStatus === "verified" && "✅ 確認通過",
      e.reviewStatus === "draft" && "待確認",
      e.clip && "影片：https://youtu.be/" + e.clip.videoId,
      e.notesZhTw && "中文說明已修改",
      e.notesEn && "English notes updated",
      e.aliases && "別名已修改",
      e.pronunciationHint && "發音提示已修改",
    ].filter(Boolean);
    return `• ${b?.en ?? e.id}（${b?.zhTw ?? ""}）— ${parts.join("；")}`;
  });
  return (
    `【體操詞庫審核 / Gymnastics Terms review】共 ${file.edits.length} 筆修改\n` +
    lines.join("\n") +
    `\n\n--- 審核資料（管理員用，請勿修改） ---\n` +
    JSON.stringify(file)
  );
}
// ---- local persistence store ------------------------------------------------
let edits: Edits = {};
let version = 0;
export let savedLocally = true;
const listeners = new Set<() => void>();
function load(): Edits {
  try {
    const v = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "{}");
    return v && typeof v === "object" && !Array.isArray(v) ? v : {};
  } catch {
    return {};
  }
}
function commit() {
  edits = Object.fromEntries(
    Object.entries(edits).filter(
      ([id, e]) => Object.keys(e).length && baseTerms.some((t) => t.id === id),
    ),
  );
  try {
    savedLocally = true;
    if (Object.keys(edits).length)
      localStorage.setItem(STORAGE_KEY, JSON.stringify(edits));
    else localStorage.removeItem(STORAGE_KEY);
  } catch {
    savedLocally = false;
  }
  replaceTerms(applyEdits(baseTerms, edits));
  version++;
  listeners.forEach((l) => l());
}
if (typeof window !== "undefined") {
  const saved = load();
  for (const base of baseTerms) {
    const e = saved[base.id];
    if (e) edits[base.id] = minimize(base, e);
  }
  commit();
}
export function setEdit(id: string, patch: ReviewEdit) {
  const base = baseTerms.find((t) => t.id === id);
  if (!base) return;
  edits = { ...edits, [id]: minimize(base, { ...edits[id], ...patch }) };
  commit();
}
export function resetTerm(id: string) {
  const { [id]: _drop, ...rest } = edits;
  edits = rest;
  commit();
}
export function resetAll() {
  edits = {};
  commit();
}
export const getEdits = () => edits;
export function useEdits() {
  useSyncExternalStore(
    (l) => (listeners.add(l), () => listeners.delete(l)),
    () => version,
  );
  return edits;
}

// Preserve changes made while a request was in flight.
export function clearSubmitted(snapshot: Edits) {
  edits = Object.fromEntries(
    Object.entries(edits).filter(([id, edit]) => !same(edit, snapshot[id])),
  );
  commit();
}
