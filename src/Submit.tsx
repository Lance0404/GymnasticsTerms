import { useRef, useState } from "react";
import { Send } from "lucide-react";
import { useText } from "./shared";
import { clearSubmitted, getEdits } from "./review";
import {
  readSetting,
  saveSetting,
  submitReview,
  validEndpoint,
  endpoint,
} from "./lib/reviewSubmit";

type Receipt = Awaited<ReturnType<typeof submitReview>>;
function receipts(): Receipt[] {
  try {
    const items = JSON.parse(readSetting("history"));
    return Array.isArray(items)
      ? items
          .filter(
            (x) =>
              typeof x?.submissionId === "string" &&
              typeof x.editCount === "number" &&
              typeof x.submittedAt === "string",
          )
          .slice(0, 10)
      : [];
  } catch {
    return [];
  }
}

export function EndpointSetting({ onChange }: { onChange: () => void }) {
  const t = useText();
  const [value, set] = useState(() => readSetting("endpoint"));
  const [message, notify] = useState("");
  return (
    <form
      className="relay"
      onSubmit={(e) => {
        e.preventDefault();
        const url = value.trim();
        if (url && !validEndpoint(url))
          return notify(
            t(
              "請輸入有效的 Apps Script /exec 網址",
              "Enter an Apps Script /exec URL",
            ),
          );
        if (!saveSetting("endpoint", url))
          return notify(t("無法儲存", "Storage unavailable"));
        onChange();
        notify(t("已更新此裝置的設定", "Updated on this device"));
      }}
    >
      <label>
        {t(
          "測試送審網址（留空恢復預設）",
          "Test endpoint (clear to use default)",
        )}
        <input
          type="url"
          value={value}
          onChange={(e) => set(e.target.value)}
          placeholder="https://script.google.com/macros/s/…/exec"
        />
      </label>
      <button>{t("儲存設定", "Save settings")}</button>{" "}
      <span role="status">{message}</span>
    </form>
  );
}

export function Submit({
  count,
  onSuccess,
}: {
  count: number;
  onSuccess: () => void;
}) {
  const t = useText(),
    dialog = useRef<HTMLDialogElement>(null),
    url = endpoint();
  const [name, setName] = useState(() => readSetting("name"));
  const pinKey = "pin-" + url;
  const [pin, setPin] = useState(() => readSetting(pinKey));
  const [remember, toggle] = useState(!!pin);
  const [busy, setBusy] = useState(false);
  const [error, fail] = useState("");
  const [receipt, setReceipt] = useState<Receipt>();
  const [history, update] = useState(receipts);
  async function send() {
    const snapshot = getEdits();
    setBusy(true);
    fail("");
    try {
      const result = await submitReview(url, pin, name.trim(), snapshot);
      saveSetting("name", name.trim());
      if (remember) saveSetting(pinKey, pin);
      else setPin("");
      const next = [result, ...history].slice(0, 10);
      update(next);
      saveSetting("history", JSON.stringify(next));
      setReceipt(result);
      clearSubmitted(snapshot);
      onSuccess();
    } catch (e) {
      fail((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <button
        className="primary"
        disabled={!count}
        onClick={() => {
          fail("");
          setReceipt(undefined);
          dialog.current?.showModal();
        }}
      >
        <Send size={17} />
        送出審核 <small>Submit Corrections</small>
      </button>
      <dialog
        className="relay"
        ref={dialog}
        aria-labelledby="submit-title"
        onCancel={(e) => {
          if (busy) e.preventDefault();
        }}
        onClose={() => {
          if (!remember) setPin("");
        }}
      >
        <h2 id="submit-title">送出審核 / Submit Corrections</h2>
        {receipt ? (
          <p role="status">
            {t(
              "已送出 " +
                receipt.editCount +
                " 筆修正！系統將於每日 21:00 自動建立審核更新",
              "Submitted " +
                receipt.editCount +
                " corrections! Reviews run daily at 21:00 Taiwan time.",
            )}
            <br />
            ID · {receipt.submissionId}
          </p>
        ) : !url ? (
          <p>
            {t(
              "線上送審待管理員啟用，您仍可分享給管理員或下載審核檔。",
              "Online submission awaits admin activation. Share with Admin and Download Review File are available.",
            )}
          </p>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void send();
            }}
          >
            <p>
              {t(
                "送出後本機修改會清除，待管理員合併後上線。內容將公開，請使用暱稱，勿填個資。",
                "Submitted edits clear locally and go live after approval. Submissions are public. Use a nickname and omit personal data.",
              )}
            </p>
            {readSetting("endpoint") && (
              <p className="warn">
                {t("測試網址", "Test endpoint")} · {url}
              </p>
            )}
            <fieldset disabled={busy}>
              <label>
                教練稱呼 / Coach Name ({t("選填", "optional")})
                <input
                  maxLength={80}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </label>
              <label>
                教練驗證碼 / Coach PIN
                <input
                  required
                  type="password"
                  autoComplete="off"
                  value={pin}
                  onChange={(e) => setPin(e.target.value)}
                />
              </label>
              <label>
                <input
                  type="checkbox"
                  checked={remember}
                  onChange={(e) => {
                    toggle(e.target.checked);
                    if (!e.target.checked) saveSetting(pinKey, "");
                  }}
                />{" "}
                {t(
                  "在此裝置記住驗證碼（限私人裝置）",
                  "Remember PIN on this private device",
                )}
              </label>
              {error && (
                <p role="alert" className="warn">
                  {error}
                </p>
              )}
              <button className="primary">
                {busy
                  ? t("送出中…", "Sending…")
                  : t("確認送出", "Confirm submission")}{" "}
                · {count}
              </button>
            </fieldset>
          </form>
        )}
        <button disabled={busy} onClick={() => dialog.current?.close()}>
          {t("關閉", "Close")}
        </button>
      </dialog>
    </>
  );
}
export function History() {
  const t = useText(),
    items = receipts();
  return items.length ? (
    <details className="panel">
      <summary>{t("本機送審紀錄", "Submission history")}</summary>
      {items.map((x) => (
        <p key={x.submissionId}>
          {new Date(x.submittedAt).toLocaleString()} · {x.editCount}{" "}
          {t("筆", "edits")} · {x.submissionId}
        </p>
      ))}
    </details>
  ) : null;
}
