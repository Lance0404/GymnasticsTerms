function reply(value) {
  return ContentService.createTextOutput(JSON.stringify(value)).setMimeType(
    ContentService.MimeType.JSON,
  );
}

function doGet() {
  return reply({ ok: true, service: "GymnasticsTerms Coach Review Relay" });
}

function validEdit(edit) {
  const text = [
    "en",
    "zhTw",
    "pronunciationHint",
    "notesZhTw",
    "notesEn",
    "submittedBy",
    "coachNote",
  ];
  const allowed = ["id", "aliases", "abbr", "reviewStatus", "clips"].concat(
    text,
  );
  const nonempty = (s) => typeof s === "string" && !!s.trim();
  if (
    !edit ||
    typeof edit.id !== "string" ||
    !/^[a-z0-9-]+$/.test(edit.id) ||
    !Object.keys(edit).every((k) => allowed.includes(k)) ||
    !Object.keys(edit).some(
      (k) => !["id", "submittedBy", "coachNote"].includes(k),
    )
  )
    return false;
  for (const key of text) {
    if (
      key in edit &&
      (typeof edit[key] !== "string" ||
        (!["pronunciationHint", "submittedBy", "coachNote"].includes(key) &&
          !nonempty(edit[key])))
    )
      return false;
  }
  for (const key of ["aliases", "abbr"]) {
    if (
      key in edit &&
      (!Array.isArray(edit[key]) || !edit[key].every(nonempty))
    )
      return false;
  }
  if (
    "reviewStatus" in edit &&
    !["draft", "verified"].includes(edit.reviewStatus)
  )
    return false;
  if ("clips" in edit) {
    if (!Array.isArray(edit.clips) || !edit.clips.length) return false;
    for (const c of edit.clips) {
      if (
        !c ||
        typeof c.videoId !== "string" ||
        !/^[\w-]{11}$/.test(c.videoId) ||
        !Object.keys(c).every((k) =>
          ["videoId", "startSec", "endSec"].includes(k),
        ) ||
        ![c.startSec, c.endSec].every(
          (v) => v === undefined || (Number.isSafeInteger(v) && v >= 0),
        ) ||
        (c.endSec !== undefined && c.endSec <= (c.startSec || 0))
      )
        return false;
    }
  }
  return true;
}

function doPost(e) {
  try {
    const props = PropertiesService.getScriptProperties().getProperties();
    const repo = props.GITHUB_REPO || "Lance0404/GymnasticsTerms";
    const branch = props.INBOX_BRANCH || "review-inbox";
    if (
      !props.GITHUB_TOKEN ||
      !props.COACH_PIN ||
      !props.COACH_PIN.trim() ||
      branch === "main"
    )
      return reply({ ok: false, error: "configuration" });
    if (!e || !e.postData || !e.postData.contents)
      return reply({ ok: false, error: "invalid" });
    const raw = e.postData.contents;
    if (
      raw.length > 102400 ||
      Utilities.newBlob(raw, "application/json").getBytes().length > 102400
    )
      return reply({ ok: false, error: "too_large" });
    let body;
    try {
      body = JSON.parse(raw);
    } catch (_) {
      return reply({ ok: false, error: "invalid" });
    }
    if (!body || body.pin !== props.COACH_PIN)
      return reply({ ok: false, error: "wrong_pin" });
    const edits = body.edits;
    if (
      !Array.isArray(edits) ||
      edits.length < 1 ||
      edits.length > 50 ||
      !edits.every(validEdit) ||
      new Set(edits.map((x) => x.id)).size !== edits.length ||
      ("coachName" in body &&
        (typeof body.coachName !== "string" || body.coachName.length > 80))
    )
      return reply({ ok: false, error: "invalid" });
    const submittedAt = new Date().toISOString();
    const submissionId =
      submittedAt.slice(0, 19).replace(/:/g, "-") +
      "Z-" +
      Utilities.getUuid().slice(0, 8);
    const path = "review-inbox/pending/" + submissionId + ".json";
    // Only persist public fields. Use server time for ordering.
    const jsonString = JSON.stringify(
      {
        format: "gymnastics-terms-review",
        version: 1,
        submissionId,
        submittedAt,
        coachName: (body.coachName || "").trim(),
        edits,
      },
      null,
      2,
    );
    const content = Utilities.base64Encode(
      Utilities.newBlob(jsonString, "application/json").getBytes(),
    );
    const response = UrlFetchApp.fetch(
      "https://api.github.com/repos/" + repo + "/contents/" + path,
      {
        method: "put",
        contentType: "application/json",
        muteHttpExceptions: true,
        headers: {
          Authorization: "Bearer " + props.GITHUB_TOKEN,
          Accept: "application/vnd.github+json",
        },
        payload: JSON.stringify({
          branch,
          message: "Receive coach review " + submissionId,
          content,
        }),
      },
    );
    if (response.getResponseCode() !== 201)
      return reply({ ok: false, error: "github" });
    return reply({ ok: true, path, submissionId, editCount: edits.length });
  } catch (_) {
    return reply({ ok: false, error: "server" });
  }
}
