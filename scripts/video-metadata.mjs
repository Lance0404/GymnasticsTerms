export async function verifyVideo(videoId) {
  if (!/^[\w-]{11}$/.test(videoId)) throw Error("Invalid YouTube ID");
  const request = async (url) => {
    const res = await fetch(url, { signal: AbortSignal.timeout(15000) });
    if (res.status !== 200)
      throw Error(videoId + " HTTP " + res.status + " " + url);
    return res;
  };
  const [meta, image] = await Promise.all([
    request(
      "https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=" +
        videoId +
        "&format=json",
    ).then((r) => r.json()),
    request("https://i.ytimg.com/vi/" + videoId + "/hqdefault.jpg"),
  ]);
  if (
    !meta.title ||
    !meta.author_name ||
    !image.headers.get("content-type")?.startsWith("image/") ||
    !(await image.arrayBuffer()).byteLength
  )
    throw Error("Missing metadata or thumbnail for " + videoId);
  return {
    videoId,
    title: meta.title,
    channel: meta.author_name,
    checkedAt: new Date().toISOString().slice(0, 10),
  };
}
