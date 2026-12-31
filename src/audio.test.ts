import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { audioUrl, playTerm, stopPlayback } from "./audio";
import { spokenText } from "../scripts/spoken-text.mjs";

const term = { id: "fx-back-handspring", en: "Back handspring" };
const speak = vi.fn(),
  cancel = vi.fn();
const premium = { lang: "en-US", name: "Andrew Natural" };
class Clip {
  static instances: Clip[] = [];
  constructor(public src: string) {
    Clip.instances.push(this);
  }
  play = vi.fn(() => Promise.resolve());
  pause = vi.fn();
  onerror?: () => void;
  onended?: () => void;
}
beforeEach(() => {
  vi.stubGlobal("Audio", Clip);
  vi.stubGlobal(
    "SpeechSynthesisUtterance",
    class {
      constructor(public text: string) {}
    },
  );
  vi.stubGlobal("window", {
    speechSynthesis: {
      speak,
      cancel,
      getVoices: () => [
        { lang: "en-US", name: "Default" },
        { lang: "en-GB", name: "Enhanced" },
        { lang: "zh-TW", name: "Natural" },
        premium,
      ],
    },
  });
});
afterEach(() => {
  stopPlayback();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
  Clip.instances = [];
});
it("uses the Pages base and skips missing or stale clips", () => {
  expect(audioUrl(term, "/GymnasticsTerms/")).toBe(
    "/GymnasticsTerms/audio/fx-back-handspring.mp3",
  );
  expect(audioUrl(term, "/")).toBe("/audio/fx-back-handspring.mp3");
  expect(audioUrl({ ...term, en: "Changed name" })).toBeUndefined();
  expect(audioUrl({ ...term, id: "draft" })).toBeUndefined();
});
it("expands combinations and eponyms inside longer terms", () => {
  expect(spokenText("BHS + LOSO")).toBe("Back handspring to layout step-out");
  expect(spokenText("Tkatchev catch drill")).toBe("Tkuh-chyov catch drill");
  expect(spokenText("Maltese cross / Swallow")).toBe(
    "Maltese cross, or swallow",
  );
});
it.each([1, 0.75])("plays at %sx without changing pitch", (speed) => {
  const state = vi.fn();
  playTerm(term, speed, state);
  const clip = Clip.instances[0];
  expect(clip.play).toHaveBeenCalledOnce();
  expect(clip).toMatchObject({
    playbackRate: speed,
    preservesPitch: true,
    webkitPreservesPitch: true,
    mozPreservesPitch: true,
  });
  expect(state).toHaveBeenLastCalledWith("playing");
  clip.onended?.();
  expect(state).toHaveBeenLastCalledWith("idle");
  expect(speak).not.toHaveBeenCalled();
});
it("speaks a draft with a high quality US voice and cancels it on replay", () => {
  playTerm({ id: "draft", en: "Kovacs" }, 0.75, vi.fn());
  expect(Clip.instances).toHaveLength(0);
  expect(speak).toHaveBeenCalledWith(
    expect.objectContaining({ text: "Koh-vach", voice: premium, rate: 0.75 }),
  );
  playTerm(term, 1, vi.fn());
  expect(cancel).toHaveBeenCalledOnce();
});
it("falls back once on a media error, ignoring late errors after cancellation", () => {
  playTerm(term, 1, vi.fn());
  const first = Clip.instances[0];
  const late = first.onerror;
  playTerm(term, 1, vi.fn());
  expect(first.pause).toHaveBeenCalledOnce();
  late?.();
  expect(speak).not.toHaveBeenCalled();
  const fail = Clip.instances[1].onerror;
  fail?.();
  fail?.();
  expect(speak).toHaveBeenCalledOnce();
  expect(speak).toHaveBeenCalledWith(
    expect.objectContaining({ voice: premium, text: term.en }),
  );
});
it("handles a rejected play promise", async () => {
  vi.stubGlobal(
    "Audio",
    class extends Clip {
      play = vi.fn(async () => {
        throw Error("blocked");
      });
    },
  );
  playTerm(term, 1, vi.fn());
  await Promise.resolve();
  expect(speak).toHaveBeenCalledOnce();
});
it("shows an error only when both playback options are unavailable", () => {
  vi.stubGlobal("window", {});
  const state = vi.fn();
  playTerm(term, 1, state);
  Clip.instances[0].onerror?.();
  expect(state).toHaveBeenLastCalledWith("error");
});
it("ignores a late speech event once a clip has taken over", () => {
  const state = vi.fn();
  playTerm({ id: "draft", en: "Gienger" }, 1, state);
  const utterance = speak.mock.calls[0][0];
  playTerm(term, 1, state);
  utterance.onend();
  expect(state).toHaveBeenLastCalledWith("playing");
  Clip.instances[0].onended?.();
  expect(state).toHaveBeenLastCalledWith("idle");
});
