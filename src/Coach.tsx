import { useState } from "react";
import { terms, type Term } from "./core";
import { Meta, Select, useText } from "./shared";
function Editor({ x, open }: { x: Term; open: boolean }) {
  const t = useText(),
    [fields, set] = useState({
      en: x.en,
      zhTw: x.zhTw,
      notes: x.notes,
      clipSuggestion: "",
      copSuggestion: "",
    }),
    [msg, notify] = useState("");
  const patch = JSON.stringify(
    {
      id: x.id,
      ...Object.fromEntries(
        Object.entries(fields).filter(
          ([k, v]) => v.trim() && v !== x[k as keyof Term],
        ),
      ),
    },
    null,
    2,
  );
  const url =
    "https://github.com/Lance0404/GymnasticsTerms/issues/new?" +
    new URLSearchParams({
      title: "Review " + x.id,
      body: "Proposed changes\n\n```json\n" + patch + "\n```",
    });
  return (
    <details className="panel" open={open || undefined}>
      <summary>
        <Meta term={x} />
        <strong>{x.en}</strong> · {x.zhTw}
      </summary>
      <p>
        {x.cop
          ? "CoP " +
            x.cop.code +
            " · " +
            x.cop.letter +
            " · " +
            x.cop.value +
            " · " +
            x.cop.source
          : ""}
      </p>
      {(Object.keys(fields) as (keyof typeof fields)[]).map((k) => (
        <label key={k} className="block my-3">
          {
            {
              en: "English",
              zhTw: "繁體中文",
              notes: t("技術筆記", "Notes"),
              clipSuggestion: t(
                "影片網址和起訖秒數",
                "Video URL and timestamps",
              ),
              copSuggestion: t("難度修正與出處", "CoP correction and source"),
            }[k]
          }
          <textarea
            rows={k === "notes" ? 3 : 1}
            value={fields[k]}
            onChange={(e) => {
              notify("");
              set({ ...fields, [k]: e.target.value });
            }}
          />
        </label>
      ))}
      <pre>{patch}</pre>
      <div className="row">
        <button
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(patch);
              notify(t("已複製", "Copied"));
            } catch {
              notify(t("請手動複製上方內容", "Copy the text above manually"));
            }
          }}
        >
          {t("複製 JSON", "Copy JSON")}
        </button>
        <a className="primary" target="_blank" rel="noreferrer" href={url}>
          {t("建立 GitHub 議題", "Open GitHub issue")}
        </a>
        {msg}
      </div>
    </details>
  );
}
export function Coach({ id }: { id?: string }) {
  const [filter, set] = useState(""),
    t = useText();
  const list = terms
    .filter(
      (x) =>
        x.reviewStatus === "draft" &&
        (filter === "clips"
          ? !x.clips.length
          : filter === "cop"
            ? x.cop?.source === "seed-unverified"
            : true),
    )
    .sort((a, b) => Number(b.id === id) - Number(a.id === id));
  return (
    <>
      <p>
        {t(
          "草稿的中文均待確認。離開前請複製修改內容，或送出 GitHub 議題。",
          "All draft translations need review. Copy edits or submit an issue before leaving.",
        )}
      </p>
      <div className="row">
        <Select
          label={t("全部草稿", "All drafts")}
          options={[
            ["clips", t("缺少影片", "Missing video")],
            ["zh", t("中文待確認", "Unverified Chinese")],
            ["cop", t("難度待確認", "Unverified CoP")],
          ]}
          value={filter}
          onChange={set}
        />
        {list.length}
      </div>
      {list.map((x) => (
        <Editor key={x.id} x={x} open={id === x.id} />
      ))}
    </>
  );
}
