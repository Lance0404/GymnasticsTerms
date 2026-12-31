import { afterEach, expect, test, vi } from "vitest";
import { submitReview, endpoint, validEndpoint } from "./reviewSubmit";
const url = "https://script.google.com/macros/s/abc-123/exec";
const edits = { test: { zhTw: "後手翻", clip: { videoId: "qkd-IrDMyj8" } } };
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});
test("uses configured Apps Script URL and rejects unrelated hosts", () => {
  vi.stubEnv("VITE_REVIEW_SUBMIT_URL", url);
  expect(endpoint()).toBe(url);
  expect(validEndpoint("https://example.org/macros/s/id/exec")).toBe(false);
});
test("uses CORS simple request and maps offline clip to clips", async () => {
  const send = vi
    .fn()
    .mockResolvedValue(
      Response.json({ ok: true, submissionId: "s1", editCount: 1 }),
    );
  vi.stubGlobal("fetch", send);
  expect(await submitReview(url, "0012", "陳", edits)).toMatchObject({
    submissionId: "s1",
    editCount: 1,
  });
  const [dest, init] = send.mock.calls[0];
  expect(dest).toBe(url);
  expect(init.method).toBe("POST");
  expect(init.headers).toEqual({ "Content-Type": "text/plain;charset=utf-8" });
  expect(JSON.parse(init.body)).toEqual({
    pin: "0012",
    coachName: "陳",
    submittedAt: expect.any(String),
    edits: [{ id: "test", zhTw: "後手翻", clips: [edits.test.clip] }],
  });
});
test.each([
  [JSON.stringify({ ok: false, error: "wrong_pin" }), "Incorrect Coach PIN"],
  ["<html>failure</html>", "unconfirmed"],
  [JSON.stringify({ ok: true, editCount: 1 }), "unconfirmed"],
  [
    JSON.stringify({ ok: true, submissionId: "s1", editCount: 2 }),
    "unconfirmed",
  ],
])("rejects %s", async (raw, message) => {
  vi.stubGlobal("fetch", async () => new Response(raw));
  await expect(submitReview(url, "123", "", edits)).rejects.toThrow(message);
});
test("reports network failures and enforces UTF8 size limit", async () => {
  vi.stubGlobal("fetch", vi.fn().mockRejectedValue(Error()));
  await expect(submitReview(url, "123", "", edits)).rejects.toThrow("Network");
  await expect(
    submitReview(url, "123", "", { test: { zhTw: "後".repeat(35000) } }),
  ).rejects.toThrow("100 KB");
  expect(fetch).toHaveBeenCalledTimes(1);
});
