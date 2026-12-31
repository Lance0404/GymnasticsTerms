import overrides from "./pronunciation-overrides.json" with { type: "json" };

const phrases = new Map(
  Object.entries(overrides).map(([key, value]) => [key.toLowerCase(), value]),
);

export function spokenText(english) {
  const term = english.trim();
  return (
    phrases.get(term.toLowerCase()) ??
    term
      .replace(/\b[\w-]+\b/g, (word) => phrases.get(word.toLowerCase()) ?? word)
      .replace(/\s*\+\s*/g, " to ")
      .replace(/\s*\/\s*/g, ", or ")
  );
}
