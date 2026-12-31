import { useContext, useState, type ReactNode } from "react";
import { Play } from "lucide-react";
import { apparatus, type Term } from "./core";
import { thumbUrl } from "./youtube";
import { Settings, useText } from "./shared";
const theme: Record<string, [string, string]> = {
  FX: ["#0f766e", "#65a30d"],
  PH: ["#7c3aed", "#db2777"],
  SR: ["#b45309", "#dc2626"],
  VT: ["#1d4ed8", "#0891b2"],
  PB: ["#be123c", "#ea580c"],
  HB: ["#334155", "#2563eb"],
  UB: ["#a21caf", "#6366f1"],
  BB: ["#0e7490", "#16a34a"],
};
const icons: Record<string, ReactNode> = {
  FX: (
    <>
      <rect x="8" y="22" width="48" height="26" rx="3" />
      <path d="M16 40c8-14 14 4 22-8l8-4m0 0-7-1m7 1-2 7" />
    </>
  ),
  PH: (
    <>
      <rect x="8" y="30" width="48" height="12" rx="6" />
      <path d="M22 30v-7h6v7M36 30v-7h6v7M16 42v12M48 42v12" />
    </>
  ),
  SR: (
    <>
      <path d="M12 6v18M52 6v18M8 6h8M48 6h8" />
      <circle cx="12" cy="34" r="9" />
      <circle cx="52" cy="34" r="9" />
    </>
  ),
  VT: (
    <>
      <path d="M26 24h26l4 14H22zM24 38v16M54 38v16" />
      <path d="M4 54l16-8v8z" />
    </>
  ),
  PB: (
    <>
      <path d="M6 28h52M6 38h52M14 28v26M50 28v26M14 38v16M50 38v16" />
    </>
  ),
  HB: <path d="M8 16h48M12 16v40M52 16v40M6 56h12M46 56h12" />,
  UB: <path d="M6 14h52M6 34h52M12 14v40M52 34v20M12 54h8M46 54h12M52 14v20" />,
  BB: <path d="M4 28h56v8H4zM14 36v20M50 36v20M8 56h12M44 56h12" />,
};
export function ApparatusIcon({
  app,
  size = 56,
}: {
  app: string;
  size?: number;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      stroke="currentColor"
      strokeWidth="3"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {icons[app]}
    </svg>
  );
}
const stamp = (s?: number, e?: number) => {
  const f = (n: number) =>
    `${Math.floor(n / 60)}:${String(n % 60).padStart(2, "0")}`;
  return s || e ? f(s ?? 0) + (e ? "–" + f(e) : "") : "";
};
export function Thumb({ term: x }: { term: Term }) {
  const { lang } = useContext(Settings),
    t = useText(),
    clip = x.clips[0],
    [quality, setQuality] = useState<"hq" | "mq" | "none">("hq"),
    [a, b] = theme[x.apparatus],
    pill = (
      <span className="thumb-pill">
        {x.apparatus} · {apparatus[x.apparatus][lang]}
      </span>
    );
  if (clip && quality !== "none")
    return (
      <div className="thumb thumb-video" aria-hidden="true">
        <img
          src={thumbUrl(clip.videoId, quality)}
          alt=""
          loading="lazy"
          onError={() => setQuality(quality === "hq" ? "mq" : "none")}
        />
        <span className="thumb-play">
          <Play size={26} fill="currentColor" />
        </span>
        {pill}
        <span className="thumb-badge">
          {stamp(clip.startSec, clip.endSec) ||
            clip.athlete ||
            "0:00 · " + clip.channel}
          {x.clips.length > 1 ? ` · ${x.clips.length}` : ""}
        </span>
      </div>
    );
  return (
    <div
      className="thumb thumb-empty"
      style={{ background: `linear-gradient(135deg, ${a}, ${b})` }}
      aria-hidden="true"
    >
      <ApparatusIcon app={x.apparatus} />
      {pill}
      <span className="thumb-diff">
        {x.cop?.letter ?? x.cop?.value ?? "D —"}
      </span>
      <span className="thumb-badge">
        {clip
          ? t("縮圖無法載入", "Preview unavailable")
          : "待補影片 / Video Needed"}
      </span>
    </div>
  );
}
