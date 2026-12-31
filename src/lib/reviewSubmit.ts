import { buildReviewFile, type Edits } from "../review";

export function readSetting(key: string) {
  try {
    return localStorage.getItem("coach-" + key) || "";
  } catch {
    return "";
  }
}
export function saveSetting(key: string, value: string) {
  try {
    if (value) localStorage.setItem("coach-" + key, value);
    else localStorage.removeItem("coach-" + key);
    return true;
  } catch {
    return false;
  }
}
export const validEndpoint = (url: string) =>
  /^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(url);
export function endpoint() {
  const url =
    readSetting("endpoint") ||
    import.meta.env.VITE_REVIEW_SUBMIT_URL?.trim() ||
    "";
  return validEndpoint(url) ? url : "";
}
const limit =
  "每次最多 50 筆、100 KB，請分批送出或下載審核檔。 / Limit 50 edits and 100 KB. Split or download the file.";
const server =
  "無法確認送出結果，請聯絡管理員。 / Submission unconfirmed. Contact the admin.";
export async function submitReview(
  url: string,
  pin: string,
  coachName: string,
  snapshot: Edits,
) {
  if (!validEndpoint(url))
    throw Error("尚未啟用 / Online submission unavailable");
  const { exportedAt: submittedAt, edits: local } = buildReviewFile(snapshot);
  const edits = local.map(({ clip, ...edit }) =>
    clip ? { ...edit, clips: [clip] } : edit,
  );
  const body = JSON.stringify({ pin, coachName, submittedAt, edits });
  if (
    !edits.length ||
    edits.length > 50 ||
    new TextEncoder().encode(body).length > 102400
  )
    throw Error(limit);
  let res: Response;
  try {
    res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body,
      signal: AbortSignal.timeout(60000),
    });
  } catch {
    throw Error(
      "連線失敗，請檢查網路並向管理員確認是否收到。 / Network failure. Check your connection and confirm receipt with the admin.",
    );
  }
  const result = await res.json().catch(() => null);
  if (result?.error === "wrong_pin")
    throw Error(
      "教練驗證碼錯誤，請重新輸入。 / Incorrect Coach PIN. Please try again.",
    );
  if (result?.error === "too_large") throw Error(limit);
  if (result?.error === "invalid")
    throw Error(
      "修正內容格式有誤，請檢查。 / Check the format of your corrections.",
    );
  if (
    !res.ok ||
    result?.ok !== true ||
    typeof result.submissionId !== "string" ||
    !result.submissionId.trim() ||
    result.editCount !== edits.length
  )
    throw Error(server);
  return {
    submissionId: result.submissionId as string,
    editCount: edits.length,
    submittedAt,
  };
}
