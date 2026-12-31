import { Submit, History, EndpointSetting } from "./Submit";
import { useState } from "react";
import {
  Download,
  Share2,
  Undo2,
  CheckCircle2,
  Circle,
  Search,
  Save,
} from "lucide-react";
import { baseTerms, terms, type Term } from "./core";
import { Select, useText } from "./shared";
import { Thumb } from "./Thumb";
import { parseYouTubeUrl, thumbUrl } from "./youtube";
import {
  buildReviewFile,
  buildShareText,
  getEdits,
  resetAll,
  savedLocally,
  resetTerm,
  reviewFileName,
  setEdit,
  useEdits,
} from "./review";
function Editor({
  x,
  open,
  onToggle,
}: {
  x: Term;
  open: boolean;
  onToggle: (expanded: boolean) => void;
}) {
  const t = useText(),
    edit = useEdits()[x.id],
    base = baseTerms.find((b) => b.id === x.id)!,
    [fields, set] = useState({
      zhTw: x.zhTw,
      en: x.en,
      aliases: x.aliases.join(", "),
      pronunciationHint: x.pronunciationHint ?? "",
      notesZhTw: x.notesZhTw,
      notesEn: x.notesEn,
    }),
    [url, setUrl] = useState(() => {
      if (!edit?.clip) return "";
      const { videoId, startSec, endSec } = edit.clip;
      const link = new URL("https://youtu.be/" + videoId);
      if (startSec) link.searchParams.set("t", String(startSec));
      if (endSec) link.searchParams.set("end", String(endSec));
      return link.href;
    }),
    parsed = url.trim() ? parseYouTubeUrl(url) : undefined,
    verified = x.reviewStatus === "verified";
  function change(k: keyof typeof fields, v: string) {
    const next = { ...fields, [k]: v };
    set(next);
    setEdit(x.id, {
      ...next,
      aliases: next.aliases
        .split(/[,，、\n]/)
        .map((s) => s.trim())
        .filter(Boolean),
    });
  }
  function revert() {
    resetTerm(x.id);
    set({
      zhTw: base.zhTw,
      en: base.en,
      aliases: base.aliases.join(", "),
      pronunciationHint: base.pronunciationHint ?? "",
      notesZhTw: base.notesZhTw,
      notesEn: base.notesEn,
    });
    setUrl("");
  }
  const labels = {
    zhTw: "中文名稱 (TC)",
    en: "English name (EN)",
    aliases: t("別名（用逗號分隔）", "Aliases (comma separated)"),
    pronunciationHint: t("發音提示", "Pronunciation hint"),
    notesZhTw: "中文說明 / 教練備註 (TC)",
    notesEn: "English Notes (EN)",
  };
  return (
    <details
      onToggle={(e) => onToggle(e.currentTarget.open)}
      className="panel coach-item"
      open={open || undefined}
    >
      <summary>
        <div className="coach-thumb">
          <Thumb key={x.clips[0]?.videoId} term={x} />
        </div>
        <div className="coach-title">
          <strong>{x.en}</strong>
          <span>{x.zhTw}</span>
          <div className="row">
            {edit && <b className="pill pill-edit">{t("已修改", "Edited")}</b>}
            <b className={"pill " + (verified ? "pill-ok" : "")}>
              {verified ? t("已確認", "Verified") : t("待確認", "To review")}
            </b>
          </div>
        </div>
      </summary>
      <button
        className={"verify " + (verified ? "on" : "")}
        aria-pressed={verified}
        onClick={() =>
          setEdit(x.id, { reviewStatus: verified ? "draft" : "verified" })
        }
      >
        {verified ? <CheckCircle2 size={20} /> : <Circle size={20} />}
        確認通過 <small>Mark Verified</small>
      </button>
      {(Object.keys(labels) as (keyof typeof fields)[]).map((k) => (
        <label key={k} className="block my-3">
          {labels[k]}
          <textarea
            rows={k.startsWith("notes") ? 3 : 1}
            lang={k === "notesZhTw" || k === "zhTw" ? "zh-Hant" : undefined}
            value={fields[k]}
            onChange={(e) => change(k, e.target.value)}
          />
        </label>
      ))}
      <label className="block my-3">
        {t("貼上 YouTube 影片網址", "Paste a YouTube link")}
        <input
          type="url"
          inputMode="url"
          placeholder="https://www.youtube.com/watch?v=… / youtu.be/… / shorts/…"
          value={url}
          onChange={(e) => {
            setUrl(e.target.value);
            const p = e.target.value.trim()
              ? parseYouTubeUrl(e.target.value)
              : null;
            setEdit(x.id, { clip: p ?? undefined });
          }}
        />
      </label>
      {parsed && (
        <div className="row clip-preview">
          <img src={thumbUrl(parsed.videoId, "mq")} alt="" width="128" />
          <span>
            ✅ {t("已辨識影片", "Video recognised")}
            {parsed.startSec ? ` · ${parsed.startSec}s` : ""}
            {parsed.endSec ? `–${parsed.endSec}s` : ""}
          </span>
        </div>
      )}
      {url.trim() && !parsed && (
        <p role="alert" className="warn">
          {t(
            "看不出這是 YouTube 影片網址，請直接貼上分享連結。",
            "That does not look like a YouTube link. Paste the share link.",
          )}
        </p>
      )}
      <div className="row">
        <small className="saved">
          <Save size={14} />{" "}
          {savedLocally
            ? t("已自動儲存在此裝置", "Saved automatically on this device")
            : t(
                "無法儲存，離開前請下載審核檔",
                "Storage unavailable. Download before leaving.",
              )}
        </small>
        {edit && (
          <button onClick={revert}>
            <Undo2 size={15} />
            {t("還原此詞條", "Undo this term")}
          </button>
        )}
      </div>
    </details>
  );
}
export function Coach({ id }: { id?: string }) {
  const [filter, set] = useState(""),
    [active, keep] = useState<string[]>([]),
    [q, setQ] = useState(""),
    [msg, notify] = useState(""),
    [config, configure] = useState(0),
    [resetKey, refresh] = useState(0),
    [raw, showRaw] = useState(false),
    t = useText(),
    edits = useEdits(),
    count = Object.keys(edits).length;
  const list = terms
    .filter(
      (x) =>
        active.includes(x.id) ||
        ((filter === "clips"
          ? !x.clips.length
          : filter === "todo"
            ? x.reviewStatus === "draft"
            : filter === "edited"
              ? edits[x.id]
              : true) &&
          [x.en, x.zhTw, ...x.aliases, x.id]
            .join(" ")
            .toLowerCase()
            .includes(q.trim().toLowerCase())),
    )
    .sort((a, b) => Number(b.id === id) - Number(a.id === id));
  const payload = () => JSON.stringify(buildReviewFile(getEdits()), null, 2);
  function download() {
    const url = URL.createObjectURL(
      new Blob([payload()], { type: "application/json" }),
    );
    Object.assign(document.createElement("a"), {
      href: url,
      download: reviewFileName(),
    }).click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    notify(
      t(
        "已下載審核檔，請傳給管理員",
        "Downloaded. Send the file to your admin.",
      ),
    );
  }
  async function share() {
    const text = buildShareText(getEdits());
    try {
      if (navigator.share) {
        await navigator.share({ title: "體操詞庫審核", text });
        return notify(t("已開啟分享", "Share sheet opened"));
      }
    } catch (e) {
      if ((e as Error).name === "AbortError") return;
    }
    try {
      await navigator.clipboard.writeText(text);
      notify(
        t(
          "已複製！請貼到 LINE / Teams 傳給管理員",
          "Copied! Paste it into LINE / Teams for your admin.",
        ),
      );
    } catch {
      notify(
        t(
          "無法複製，請改用「下載審核檔」",
          "Could not copy. Use Download Review File instead.",
        ),
      );
    }
  }
  return (
    <>
      <p>
        {t(
          "點開詞條即可修改。變更會自動儲存在此裝置，整個網站都會立即更新。完成後可送審、分享或下載。",
          "Edit any term and leave whenever you like. Changes save on this device and show across the site right away. Submit, share or download when ready.",
        )}
      </p>
      <div className="panel sync-bar">
        <b className={"pill " + (count ? "pill-edit" : "")}>
          {count
            ? `本機暫存 ${count} 筆修改 / ${count} unsynced edit${count > 1 ? "s" : ""} on this device`
            : t("尚無修改", "No edits yet")}
        </b>
        <div className="row">
          <Submit
            key={config}
            count={count}
            onSuccess={() => {
              refresh((n) => n + 1);
              notify("");
            }}
          />
          <button disabled={!count} onClick={share}>
            <Share2 size={17} />
            分享給管理員 <small>Share with Admin</small>
          </button>
          <button disabled={!count} onClick={download}>
            <Download size={17} />
            下載審核檔 <small>Download Review File</small>
          </button>
          <button
            disabled={!count}
            onClick={() => {
              if (
                confirm(
                  t("確定要還原全部修改嗎？", "Undo all edits on this device?"),
                )
              ) {
                resetAll();
                refresh((n) => n + 1);
                notify("");
              }
            }}
          >
            <Undo2 size={17} />
            {t("全部還原", "Undo all")}
          </button>
        </div>
        {msg && <div role="status">{msg}</div>}
      </div>
      <History />
      <div className="row">
        <div className="search coach-search">
          <Search size={18} />
          <input
            type="search"
            aria-label={t("搜尋", "Search")}
            placeholder={t("搜尋詞條", "Search terms")}
            value={q}
            onChange={(e) => {
              keep([]);
              setQ(e.target.value);
            }}
          />
        </div>
        <Select
          label={t("全部詞條", "All terms")}
          options={[
            ["todo", t("待確認", "To review")],
            ["clips", t("缺少影片", "Missing video")],
            ["edited", t("我改過的", "My edits")],
          ]}
          value={filter}
          onChange={(value) => {
            keep([]);
            set(value);
          }}
        />
        {list.length}
      </div>
      {list.map((x) => (
        <Editor
          key={resetKey + x.id}
          x={x}
          open={id === x.id}
          onToggle={(expanded) =>
            keep((ids) =>
              expanded ? [...ids, x.id] : ids.filter((v) => v !== x.id),
            )
          }
        />
      ))}
      <details className="panel admin-tools">
        <summary>管理員進階工具 (Admin Only)</summary>
        <EndpointSetting onChange={() => configure((n) => n + 1)} />
        <p>
          {t(
            "管理員：把審核檔放進專案後執行 npm run apply-review -- <檔案>，檢查差異、提交並推送。",
            "Admin: run npm run apply-review -- <file>, inspect changes, commit and push.",
          )}
        </p>
        <button onClick={() => showRaw(!raw)}>
          {raw
            ? t("隱藏資料", "Hide data")
            : t("顯示審核資料", "Show review data")}
        </button>
        {raw && (
          <>
            <pre>{payload()}</pre>
            <button
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(payload());
                  notify(t("已複製", "Copied"));
                } catch {
                  notify(t("請手動複製", "Copy manually"));
                }
              }}
            >
              {t("複製 JSON", "Copy JSON")}
            </button>
          </>
        )}
      </details>
    </>
  );
}
