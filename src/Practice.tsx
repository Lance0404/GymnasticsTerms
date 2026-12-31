import { useState } from "react";
import {
  apparatus,
  defaults,
  matches,
  terms,
  schedule,
  parseProgress,
  shuffle,
  type Progress,
  type Term,
} from "./core";
import { FilterBar, Meta, Speak, Speed, useText, Select } from "./shared";
const key = "gym-terms-leitner-v1";
function read() {
  try {
    return parseProgress(localStorage.getItem(key) ?? "{}");
  } catch {
    return null;
  }
}
export function Cards() {
  const t = useText(),
    [f, set] = useState(defaults),
    [progress, save] = useState(read),
    [mode, choose] = useState(""),
    [flip, show] = useState(false),
    [error, warn] = useState(""),
    [now, tick] = useState(Date.now);
  const pool = terms.filter((x) => matches(x, f));
  const due = pool
    .filter((x) => (progress?.[x.id]?.due ?? 0) <= now)
    .sort(
      (a, b) => (progress?.[a.id]?.due ?? 0) - (progress?.[b.id]?.due ?? 0),
    );
  const x = due[0];
  function persist(p: Progress) {
    save(p);
    show(false);
    tick(Date.now());
    try {
      localStorage.setItem(key, JSON.stringify(p));
      warn("");
    } catch {
      warn(t("無法儲存，請匯出備份", "Storage unavailable. Export a backup."));
    }
  }
  function score(ok: boolean) {
    persist({ ...progress, [x.id]: schedule(progress?.[x.id], ok) });
  }
  return (
    <>
      <div className="row">
        <Select
          label={t("中文 → 英文", "Chinese → English")}
          value={mode}
          onChange={(v) => {
            choose(v);
            show(false);
          }}
          options={[
            ["en", t("英文 → 中文", "English → Chinese")],
            ["audio", t("聽力辨識", "Listening")],
          ]}
        />
        <Speed />
      </div>
      <FilterBar
        f={f}
        set={(v) => {
          set(v);
          show(false);
          tick(Date.now());
        }}
      />
      <div className="row">
        {t("待練習", "Due")} {due.length} / {pool.length} ·{" "}
        {t("已學", "Studied")} {pool.filter((x) => progress?.[x.id]).length} ·{" "}
        {t("熟練", "Box 5")}{" "}
        {pool.filter((x) => progress?.[x.id]?.box === 5).length}
      </div>
      <section className="panel practice">
        {!progress ? (
          <p>
            {t(
              "紀錄損毀，請匯入備份。",
              "Invalid saved data. Import a backup.",
            )}
          </p>
        ) : !x ? (
          <>
            <h2>
              {pool.length
                ? t("本次練習完成", "All caught up")
                : t("沒有符合的字卡", "No matching cards")}
            </h2>
            <button onClick={() => tick(Date.now())}>
              {t("更新到期字卡", "Refresh due cards")}
            </button>
          </>
        ) : (
          <>
            <Meta term={x} />
            {mode === "audio" ? (
              <Speak term={x} label={t("播放題目", "Listen")} />
            ) : (
              <h2>{mode ? x.en : x.zhTw}</h2>
            )}
            {mode === "en" && <Speak term={x} />}
            {!flip ? (
              <button className="primary" onClick={() => show(true)}>
                {t("翻開答案", "Reveal answer")}
              </button>
            ) : (
              <>
                <h2>
                  {mode === "audio"
                    ? x.en + " · " + x.zhTw
                    : mode
                      ? x.zhTw
                      : x.en}
                </h2>
                {!mode && <Speak term={x} />}
                <p>{x.notesZhTw}</p>
                <p>{x.notesEn}</p>
                <div className="row justify-center">
                  <button onClick={() => score(false)}>
                    {t("再練一次 · 10 分鐘", "Again · 10 min")}
                  </button>
                  <button className="primary" onClick={() => score(true)}>
                    {t("記得", "Got it")} ·{" "}
                    {[1, 3, 7, 14, 30][Math.min(progress[x.id]?.box ?? 0, 4)]}
                    {t(" 天", "d")}
                  </button>
                </div>
              </>
            )}
          </>
        )}
      </section>
      <div className="row">
        {progress && (
          <a
            className="link"
            download="gym-progress.json"
            href={
              "data:application/json;charset=utf-8," +
              encodeURIComponent(JSON.stringify(progress))
            }
          >
            {t("匯出備份", "Export JSON")}
          </a>
        )}
        <label className="link cursor-pointer">
          {t("匯入備份", "Import JSON")}
          <input
            type="file"
            className="sr-only"
            accept=".json"
            onChange={async (e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (!file) return;
              try {
                const p = parseProgress(await file.text());
                if (
                  confirm(
                    t(
                      "要以備份取代所有進度嗎？",
                      "Replace all progress with backup?",
                    ),
                  )
                )
                  persist(p);
              } catch {
                warn(t("備份格式錯誤", "Invalid backup"));
              }
            }}
          />
        </label>
        <small>
          {t("進度僅儲存在此瀏覽器", "Progress is saved in this browser only")}
        </small>
      </div>
      {error && <p role="alert">{error}</p>}
    </>
  );
}
function round(app: string) {
  const pool = shuffle(terms.filter((x) => !app || app === x.apparatus));
  return Array.from({ length: 10 }, (_, i) => {
    const term = pool[i % pool.length];
    const wrong = [
      ...new Set(
        shuffle(pool)
          .map((x) => x.zhTw)
          .filter((z) => z !== term.zhTw),
      ),
    ].slice(0, 3);
    return { term, answers: shuffle([...wrong, term.zhTw]) };
  });
}
export function Quiz() {
  const t = useText(),
    [f, set] = useState(defaults),
    [audio, toggle] = useState(false),
    [questions, begin] = useState(() => round("")),
    [i, next] = useState(0),
    [choice, pick] = useState(""),
    [missed, miss] = useState<Term[]>([]);
  function reset(app: string) {
    begin(round(app));
    next(0);
    pick("");
    miss([]);
  }
  const q = questions[i];
  return (
    <>
      <div className="row">
        <Select
          label={t("全部器械", "All apparatus")}
          value={f.app}
          onChange={(app) => {
            set({ ...f, app });
            reset(app);
          }}
          options={Object.entries(apparatus).map(([code, [zh, en]]) => [
            code,
            code + " · " + t(zh, en),
          ])}
        />
        <button
          aria-pressed={audio}
          onClick={() => {
            toggle(!audio);
            reset(f.app);
          }}
        >
          {t("聽力測驗", "Listening")} {audio ? "✓" : ""}
        </button>
        <Speed />
      </div>
      <section className="panel practice">
        {q ? (
          <>
            <div>{i + 1} / 10</div>
            <progress value={i + 1} max={10} />
            <Meta term={q.term} />
            {(!audio || choice) && <h2>{q.term.en}</h2>}
            <Speak
              term={q.term}
              label={audio ? t("播放題目", "Listen") : undefined}
            />
            <div className="grid sm:grid-cols-2 gap-3">
              {q.answers.map((a) => (
                <button
                  key={a}
                  className={
                    choice
                      ? a === q.term.zhTw
                        ? "correct"
                        : a === choice
                          ? "incorrect"
                          : ""
                      : ""
                  }
                  disabled={!!choice}
                  onClick={() => {
                    pick(a);
                    if (a !== q.term.zhTw) miss([...missed, q.term]);
                  }}
                >
                  {a}
                </button>
              ))}
            </div>
            {choice && (
              <>
                <strong aria-live="polite">
                  {choice === q.term.zhTw
                    ? t("答對了！", "Correct!")
                    : t("正確答案為 ", "Answer is ") + q.term.zhTw}
                </strong>
                <button
                  className="primary"
                  onClick={() => {
                    pick("");
                    next(i + 1);
                  }}
                >
                  {i === 9 ? t("查看結果", "Results") : t("下一題", "Next")}
                </button>
              </>
            )}
          </>
        ) : (
          <>
            <h2>{10 - missed.length} / 10</h2>
            <h3>
              {missed.length
                ? t("錯題複習", "Missed terms")
                : t("全部答對！", "Perfect score!")}
            </h3>
            {missed.map((x, j) => (
              <div className="row justify-center" key={j}>
                <a href={"#/term/" + x.id}>
                  {x.en} · {x.zhTw}
                </a>
                <Speak term={x} />
              </div>
            ))}
            <button className="primary" onClick={() => reset(f.app)}>
              {t("再測一次", "New round")}
            </button>
          </>
        )}
      </section>
    </>
  );
}
