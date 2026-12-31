import { spokenText } from "../scripts/spoken-text.mjs";

declare const __AUDIO_TERMS__: Record<string, string>;
type Term = { id: string; en: string };
export type PlaybackStatus = "idle" | "playing" | "error";
let active: (() => void) | undefined;

export function audioUrl(term: Term, base = import.meta.env.BASE_URL) {
  return __AUDIO_TERMS__[term.id] === spokenText(term.en)
    ? `${base}audio/${term.id}.mp3`
    : undefined;
}

export function bestVoice(voices: SpeechSynthesisVoice[]) {
  function score(v: SpeechSynthesisVoice) {
    const quality = /natural|neural|enhanced|premium/i.test(v.name)
      ? 2
      : /google|samantha/i.test(v.name)
        ? 1
        : 0;
    return (/^en[-_]US$/i.test(v.lang) ? 3 : 0) + quality;
  }
  return voices
    .filter((v) => /^en(?:[-_]|$)/i.test(v.lang))
    .sort((a, b) => score(b) - score(a))[0];
}

export function stopPlayback() {
  active?.();
}

export function playTerm(
  term: Term,
  speed: number,
  update: (status: PlaybackStatus) => void,
) {
  stopPlayback();
  let audio: HTMLAudioElement | undefined;
  let speaking = false;
  function releaseAudio() {
    if (!audio) return;
    audio.onerror = audio.onended = null;
    audio.pause();
    audio = undefined;
  }
  function finish(status: PlaybackStatus = "idle") {
    if (active !== stop) return;
    active = undefined;
    releaseAudio();
    update(status);
  }
  function stop() {
    if (active !== stop) return;
    finish();
    if (speaking) window.speechSynthesis?.cancel();
  }
  function fallback() {
    if (active !== stop || speaking) return;
    releaseAudio();
    speaking = true;
    try {
      const synth = window.speechSynthesis;
      const utterance = new SpeechSynthesisUtterance(spokenText(term.en));
      utterance.lang = "en-US";
      utterance.rate = speed;
      utterance.voice = bestVoice(synth.getVoices()) ?? null;
      utterance.onend = () => finish();
      utterance.onerror = (e) =>
        finish(
          ["canceled", "interrupted"].includes(e.error) ? "idle" : "error",
        );
      synth.speak(utterance);
    } catch {
      finish("error");
    }
  }
  active = stop;
  update("playing");
  const url = audioUrl(term);
  if (url) {
    try {
      audio = new Audio(url);
      audio.playbackRate = speed;
      audio.preservesPitch = true;
      Object.assign(audio, {
        webkitPreservesPitch: true,
        mozPreservesPitch: true,
      });
      audio.onended = () => finish();
      audio.onerror = fallback;
      audio.play().catch(fallback);
    } catch {
      fallback();
    }
  } else fallback();
  return stop;
}
