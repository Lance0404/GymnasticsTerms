import { createContext, useContext, useState, type ReactNode } from "react";
import { Volume2, RotateCcw } from "lucide-react";
import {
  apparatus,
  kinds,
  terms,
  defaults,
  type Filters,
  type Term,
} from "./core";
export const Settings = createContext({ lang: 0, speed: 1, toggle: () => {} });
export function useText() {
  const { lang } = useContext(Settings);
  return (zh: string, en: string) => (lang ? en : zh);
}
export function Speak({ term, label }: { term: Term; label?: string }) {
  const { speed } = useContext(Settings),
    t = useText();
  const [error, setError] = useState(false);
  function play() {
    try {
      speechSynthesis.cancel();
      const speech = new SpeechSynthesisUtterance(term.en);
      speech.lang = "en-US";
      speech.rate = speed;
      speech.onerror = (e) => {
        if (!["canceled", "interrupted"].includes(e.error)) setError(true);
      };
      setError(false);
      speechSynthesis.speak(speech);
    } catch {
      setError(true);
    }
  }
  return (
    <>
      <button
        className="sound"
        aria-label={t("播放發音", "Listen")}
        onClick={play}
      >
        <Volume2 size={19} />
        {label}
      </button>
      {error && (
        <small role="alert">{t("此裝置無法發音", "Speech unavailable")}</small>
      )}
    </>
  );
}
export function Speed() {
  const { speed, toggle } = useContext(Settings);
  return (
    <button className="speed" onClick={toggle}>
      {speed === 1 ? "1.0" : "0.75"}×
    </button>
  );
}
export function Meta({ term: x }: { term: Term }) {
  const { lang } = useContext(Settings);
  return (
    <div className="meta">
      <b>
        {x.apparatus} · {apparatus[x.apparatus][lang]}
      </b>{" "}
      {x.discipline === "BOTH" ? "MAG / WAG" : x.discipline} <span>·</span>{" "}
      {kinds[x.kind][lang]}
    </div>
  );
}
export function Select({
  value,
  onChange,
  label,
  options,
}: {
  value: string;
  onChange: (s: string) => void;
  label: string;
  options: [string, string][];
}) {
  return (
    <select
      aria-label={label}
      value={value}
      onChange={(e) => onChange(e.target.value)}
    >
      <option value="">{label}</option>
      {options.map(([v, s]) => (
        <option key={v} value={v}>
          {s}
        </option>
      ))}
    </select>
  );
}
export function FilterBar({
  f,
  set,
  full = false,
  children,
}: {
  f: Filters;
  set: (f: Filters) => void;
  full?: boolean;
  children?: ReactNode;
}) {
  const t = useText(),
    { lang } = useContext(Settings);
  function field(
    key: keyof Filters,
    label: string,
    options: [string, string][],
  ) {
    return (
      <Select
        label={label}
        value={f[key]}
        options={options}
        onChange={(v) => set({ ...f, [key]: v })}
      />
    );
  }
  return (
    <div className="flex flex-wrap gap-2 items-center">
      {field("discipline", t("全部組別", "All disciplines"), [
        ["MAG", t("男子 MAG", "MAG")],
        ["WAG", t("女子 WAG", "WAG")],
      ])}
      {field(
        "app",
        t("全部器械", "All apparatus"),
        Object.entries(apparatus).map(([key, [zh, en]]) => [
          key,
          key + " · " + zh + " " + en,
        ]),
      )}
      {field(
        "kind",
        t("全部類型", "All types"),
        Object.entries(kinds).map(([key, v]) => [key, v[lang]]),
      )}
      {full &&
        field(
          "letter",
          t("難度", "Difficulty"),
          [
            ...new Set(
              terms.flatMap((x) => (x.cop?.letter ? [x.cop.letter] : [])),
            ),
          ]
            .sort()
            .map((l) => [l, l]),
        )}
      {full &&
        field("status", t("審核狀態", "Review status"), [
          ["verified", t("已確認", "Verified")],
          ["draft", t("待審核", "Draft")],
        ])}
      {children}
      {Object.values(f).some(Boolean) && (
        <button onClick={() => set(defaults)}>
          <RotateCcw size={15} />
          {t("重設", "Reset")}
        </button>
      )}
    </div>
  );
}
