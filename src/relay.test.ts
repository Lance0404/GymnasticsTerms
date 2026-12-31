import { test, expect, vi } from "vitest";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
const source = readFileSync("relay/google-apps-script/Code.gs", "utf8");
function relay() {
  const fetch = vi.fn().mockReturnValue({ getResponseCode: () => 201 });
  const post = runInNewContext(source + "\ndoPost", {
    PropertiesService: {
      getScriptProperties: () => ({
        getProperties: () => ({ GITHUB_TOKEN: "token123", COACH_PIN: "0012" }),
      }),
    },
    ContentService: {
      createTextOutput: (s: string) => ({ setMimeType: () => JSON.parse(s) }),
      MimeType: { JSON: "json" },
    },
    Utilities: {
      getUuid: () => "abcdef12",
      newBlob: (s: string) => ({ getBytes: () => Buffer.from(s) }),
      base64Encode: (b: Buffer) => b.toString("base64"),
    },
    UrlFetchApp: { fetch },
  });
  return {
    fetch,
    send: (body: unknown) =>
      post({ postData: { contents: JSON.stringify(body) } }),
  };
}
const edit = { id: "example", zhTw: "後手翻" };
test("relay commits UTF-8 without secrets only to the inbox", () => {
  const { fetch, send } = relay();
  const res = send({ pin: "0012", edits: [edit] });
  expect(res.ok).toBe(true);
  expect(res.path).toMatch(/^review-inbox\/pending\/.*Z-abcdef12.json$/);
  const request = JSON.parse(fetch.mock.calls[0][1].payload);
  expect(request.branch).toBe("review-inbox");
  const json = Buffer.from(request.content, "base64").toString("utf8");
  expect(JSON.parse(json).edits).toEqual([edit]);
  expect(json).not.toMatch(/"pin"|token123/);
});
test("relay checks PIN type, field allowlist, sizes and count before writes", () => {
  const { fetch, send } = relay();
  expect(send({ pin: 12, edits: [edit] }).error).toBe("wrong_pin");
  for (const edits of [
    [],
    Array(51).fill(edit),
    [{ ...edit, cop: {} }],
    [{ ...edit, zhTw: "後".repeat(35000) }],
  ])
    expect(send({ pin: "0012", edits }).ok).toBe(false);
  expect(fetch).not.toHaveBeenCalled();
});
