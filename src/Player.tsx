import { useEffect, useRef, useState } from "react";
import { PlayCircle, Repeat, RotateCcw, ExternalLink } from "lucide-react";
import { embed, search, watch, type Term, type Clip } from "./core";
import { useText } from "./shared";
let api: Promise<void> | undefined;
function loadAPI() {
  if (!api)
    api = new Promise<void>((resolve, reject) => {
      Object.assign(window, { onYouTubeIframeAPIReady: resolve });
      const script = document.createElement("script");
      script.src = "https://www.youtube.com/iframe_api";
      script.onerror = () => {
        api = undefined;
        reject();
      };
      document.head.append(script);
    });
  return api;
}
function Video({ clip, alternate }: { clip: Clip; alternate?: () => void }) {
  const t = useText(),
    host = useRef<HTMLDivElement>(null),
    player = useRef<YT.Player | null>(null);
  const [active, start] = useState(false),
    [ready, setReady] = useState(false),
    [error, fail] = useState(0),
    [rate, setRate] = useState(1),
    [loop, setLoop] = useState(false);
  const prefs = useRef({ loop, rate });
  function replay() {
    player.current?.loadVideoById({
      videoId: clip.videoId,
      startSeconds: clip.startSec ?? 0,
      endSeconds: clip.endSec,
    });
    player.current?.setPlaybackRate(prefs.current.rate);
  }
  useEffect(() => {
    if (!active) return;
    let gone = false;
    const timeout = setTimeout(() => fail(-1), 15000);
    loadAPI()
      .then(() => {
        if (gone) return;
        const frame = document.createElement("iframe");
        frame.src = embed(clip, location.origin);
        frame.title = clip.title || clip.channel;
        frame.allow =
          "autoplay; encrypted-media; picture-in-picture; fullscreen";
        frame.referrerPolicy = "strict-origin-when-cross-origin";
        host.current!.replaceChildren(frame);
        player.current = new YT.Player(frame, {
          events: {
            onReady: () => {
              clearTimeout(timeout);
              setReady(true);
              fail(0);
            },
            onError: (e) => {
              clearTimeout(timeout);
              fail(e.data);
            },
            onStateChange: (e) => {
              if (e.data === YT.PlayerState.ENDED && prefs.current.loop)
                replay();
              if (
                e.data === YT.PlayerState.PLAYING &&
                e.target.getPlaybackRate() !== prefs.current.rate
              )
                e.target.setPlaybackRate(prefs.current.rate);
            },
          },
        });
      })
      .catch(() => {
        if (!gone) fail(-1);
      });
    return () => {
      gone = true;
      clearTimeout(timeout);
      player.current?.destroy();
      player.current = null;
    };
  }, [active, clip]);
  return (
    <>
      {!active ? (
        <button className="video" onClick={() => start(true)}>
          <PlayCircle size={44} />
          {t("載入 YouTube 影片", "Load YouTube video")}
        </button>
      ) : (
        <div ref={host} className={error ? "hidden" : "video"}>
          {t("載入中…", "Loading…")}
        </div>
      )}
      {error !== 0 ? (
        <div className="warn" role="alert">
          {t(
            "無法嵌入播放，請改用 YouTube。",
            "Playback unavailable. Open YouTube.",
          )}{" "}
          {error > 0 && error}
          {alternate && (
            <button onClick={alternate}>
              {t("試試另一段影片", "Try another clip")}
            </button>
          )}
        </div>
      ) : (
        ready && (
          <div className="row">
            <select
              aria-label={t("播放速度", "Playback rate")}
              value={rate}
              onChange={(e) => {
                const v = Number(e.target.value);
                prefs.current.rate = v;
                setRate(v);
                player.current?.setPlaybackRate(v);
              }}
            >
              {[0.25, 0.5, 0.75, 1].map((v) => (
                <option key={v} value={v}>
                  {v}×
                </option>
              ))}
            </select>
            <button onClick={replay}>
              <RotateCcw size={16} />
              {t("重播", "Replay")}
            </button>
            <button
              aria-pressed={loop}
              onClick={() => {
                prefs.current.loop = !loop;
                setLoop(!loop);
              }}
            >
              <Repeat size={16} />
              {t("循環", "Loop")}
            </button>
          </div>
        )
      )}
      <p>
        {clip.title} · {clip.channel}
      </p>
      <a className="link" href={watch(clip)} target="_blank" rel="noreferrer">
        {t("在 YouTube 觀看", "Watch on YouTube")} <ExternalLink size={15} />
      </a>
    </>
  );
}
export function Player({ term }: { term: Term }) {
  const [i, set] = useState(0),
    t = useText(),
    clips = term.clips;
  return clips.length ? (
    <>
      {clips.length > 1 && (
        <div className="row">
          {clips.map((c, j) => (
            <button key={j} aria-pressed={i === j} onClick={() => set(j)}>
              {j + 1} · {c.channel}
            </button>
          ))}
        </div>
      )}
      <Video
        key={i}
        clip={clips[i]}
        alternate={
          clips.length > 1 ? () => set((i + 1) % clips.length) : undefined
        }
      />
    </>
  ) : (
    <>
      <a
        className="primary"
        target="_blank"
        rel="noreferrer"
        href={search(term.en)}
      >
        {t("在 YouTube 搜尋奧運影片", "Search Olympic clips on YouTube")}{" "}
        <ExternalLink size={16} />
      </a>
      <p>
        {t(
          "教練可到「教練審詞」提交影片連結與起訖秒數。",
          "Coaches can submit a video link and timestamps in Coach review.",
        )}
      </p>
      <a className="link" href={"#/coach/" + term.id}>
        {t("新增影片建議", "Suggest a clip")}
      </a>
    </>
  );
}
