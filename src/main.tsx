import { stopPlayback } from "./audio";
import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  BookOpen,
  Layers,
  ClipboardCheck,
  Timer,
  Languages,
  ArrowLeft,
  Search,
  ChevronRight,
  CirclePlay,
} from "lucide-react";
import { defaults, matches, terms, type Term, type Filters } from "./core";
import { FilterBar, Meta, Settings, Speak, Speed, useText } from "./shared";
import { Cards, Quiz } from "./Practice";
import { Player } from "./Player";
import { Coach } from "./Coach";
import { Thumb } from "./Thumb";
import { useEdits } from "./review";
import "./style.css";
const pages = [
  ["browse", "動作詞庫", "Dictionary", BookOpen],
  ["cards", "字卡練習", "Flashcards", Layers],
  ["quiz", "隨堂測驗", "Quick quiz", Timer],
  ["coach", "教練審詞", "Coach review", ClipboardCheck],
] as const;
function Browse({ f, set }: { f: Filters; set: (v: Filters) => void }) {
  const t = useText(),
    list = terms.filter((x) => matches(x, f));
  return (
    <>
      <div className="hero">
        <div className="eyebrow">MAG & WAG　 /　 ARTISTIC GYMNASTICS</div>
        <h1>{t("動作詞庫", "Dictionary")}</h1>
        <div className="search">
          <Search size={21} />
          <input
            type="search"
            aria-label={t("搜尋", "Search")}
            placeholder={t(
              "搜尋英文、中文、縮寫或難度編號",
              "Search terms, abbreviations or CoP codes",
            )}
            value={f.query}
            onChange={(e) => set({ ...f, query: e.target.value })}
          />
        </div>
      </div>
      <FilterBar f={f} set={set} full />
      <div className="row justify-between">
        <strong>
          {list.length} {t("個詞條", "terms")}
        </strong>
        <div className="flex items-center gap-2 text-sm">
          {t("發音速度", "Speech rate")}
          <Speed />
        </div>
      </div>
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {list.map((x) => (
          <article className="card" key={x.id}>
            <Thumb term={x} />
            <Meta term={x} />
            <a href={"#/term/" + x.id}>
              <h2>{x.en}</h2>
              <span>{x.zhTw}</span>
            </a>
            <div className="flex items-center gap-2 mt-auto pt-5">
              <Speak term={x} />
              {x.clips.length > 0 && (
                <span className="clip">
                  <CirclePlay size={15} />
                  {x.clips.length}
                </span>
              )}
              <small>
                {x.reviewStatus === "draft"
                  ? t("待審核", "Draft")
                  : t("已確認", "Verified")}
              </small>
              <ChevronRight className="ml-auto" size={18} />
            </div>
          </article>
        ))}
      </div>
      {!list.length && (
        <div className="panel">
          {t(
            "找不到符合的詞條，請試試其他關鍵字或重設篩選。",
            "No matches. Try another keyword or reset filters.",
          )}
        </div>
      )}
    </>
  );
}
function Detail({ x }: { x: Term }) {
  const t = useText(),
    c = x.cop;
  return (
    <>
      <a href="#/browse" className="link">
        <ArrowLeft size={18} />
        {t("回詞庫", "Dictionary")}
      </a>
      <div className="grid md:grid-cols-2 gap-5">
        <section className="panel">
          <Meta term={x} />
          <h1>{x.en}</h1>
          <h2>{x.zhTw}</h2>
          <div className="row">
            <Speak term={x} />
            <Speed />
            {x.pronunciationHint}
          </div>
          {x.aliases.length > 0 && (
            <p>
              {t("別名", "Aliases")} · {x.aliases.join(" / ")}
            </p>
          )}
          {x.abbr.length > 0 && (
            <p>
              {t("縮寫", "Abbreviations")} · {x.abbr.join(" / ")}
            </p>
          )}
          <h3>{t("技術筆記", "Technical notes")}</h3>
          <div className="notes">
            <p lang="zh-Hant">
              <b>中文說明</b>
              {x.notesZhTw}
            </p>
            <p lang="en">
              <b>English Notes</b>
              {x.notesEn}
            </p>
          </div>
          {c && (
            <div className={c.source === "verified" ? "" : "warn"}>
              <b>
                CoP {c.edition} · {c.code} · {c.letter} {c.value}
              </b>
              <div>
                {t("組別", "Group")} {c.group} ·{" "}
                {c.source === "seed-unverified"
                  ? t(
                      "種子資料未核實，請勿用於評分",
                      "Unverified seed data. Do not use for scoring.",
                    )
                  : t("已確認", "Verified")}
              </div>
            </div>
          )}
          {x.reviewStatus === "draft" && (
            <a className="link" href={"#/coach/" + x.id}>
              {t(
                "翻譯待審核 · 提出修正",
                "Draft translation · Suggest changes",
              )}{" "}
              →
            </a>
          )}
        </section>
        <section className="panel">
          <h3>{t("動作影片", "Video clips")}</h3>
          <Player term={x} />
        </section>
      </div>
    </>
  );
}
function App() {
  const edits = useEdits(),
    edited = Object.keys(edits).length;
  const [hash, go] = useState(location.hash),
    [lang, set] = useState(0),
    [speed, rate] = useState(1),
    [f, filter] = useState(defaults);
  useEffect(() => {
    // Some browsers populate the fallback voice list asynchronously.
    window.speechSynthesis?.getVoices();
    function changed() {
      go(location.hash);
      window.scrollTo(0, 0);
      stopPlayback();
    }
    window.addEventListener("hashchange", changed);
    return () => window.removeEventListener("hashchange", changed);
  }, []);
  useEffect(() => {
    document.documentElement.lang = lang ? "en" : "zh-TW";
  }, [lang]);
  const [, path, id] = hash.split("/"),
    page = pages.find((p) => p[0] === path) ?? pages[0];
  const term = path === "term" && terms.find((x) => x.id === id);
  return (
    <Settings.Provider
      value={{ lang, speed, toggle: () => rate(speed === 1 ? 0.75 : 1) }}
    >
      <header>
        <div className="wrap flex items-center justify-between">
          <a className="brand" href="#/browse">
            <svg width="36" height="36" viewBox="0 0 36 36" aria-hidden="true">
              <rect width="36" height="36" rx="10" fill="#00695f" />
              <path
                d="M8 11h20M13 11v8m10-8v8"
                stroke="white"
                strokeWidth="2.4"
              />
              <g fill="none" stroke="#deff83" strokeWidth="2.4">
                <circle cx="12" cy="23" r="4" />
                <circle cx="24" cy="23" r="4" />
              </g>
            </svg>
            Gymnastics<span>Terms</span>
          </a>
          <nav>
            {pages.map(([key, zh, en, Icon]) => (
              <a
                key={key}
                aria-current={page[0] === key ? "page" : undefined}
                href={"#/" + key}
              >
                <Icon size={18} />
                {lang ? en : zh}
              </a>
            ))}
          </nav>
          <button className="lang" onClick={() => set(1 - lang)}>
            <Languages size={17} />
            {lang ? "繁體中文" : "English"}
          </button>
        </div>
      </header>
      {edited > 0 && path !== "coach" && (
        <a className="local-badge" href="#/coach">
          本機暫存 {edited} 筆修改 / {edited} unsynced edits on this device
        </a>
      )}
      <main className="wrap">
        {page[0] !== "browse" && <h1>{lang ? page[2] : page[1]}</h1>}
        {term ? (
          <Detail key={id} x={term} />
        ) : path === "cards" ? (
          <Cards />
        ) : path === "quiz" ? (
          <Quiz />
        ) : path === "coach" ? (
          <Coach id={id} />
        ) : (
          <Browse f={f} set={filter} />
        )}
      </main>
    </Settings.Provider>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
