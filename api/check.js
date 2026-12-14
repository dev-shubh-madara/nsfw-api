const { classify, verdict } = require("../lib/detector");
const { send, checkKey, readImage } = require("../lib/http");

module.exports = async (req, res) => {
  if (req.method !== "POST") return send(res, 405, { error: "Use POST" });
  const auth = checkKey(req);
  if (auth === 503) return send(res, 503, { error: "API_KEY is not set on the server" });
  if (auth !== 200) return send(res, 401, { error: "Wrong or missing API key" });

  try {
    const image = await readImage(req);
    if (!image.length) return send(res, 400, { error: "No image received" });
    const started = Date.now();
    const threshold = Number(process.env.NSFW_THRESHOLD) || 0.7;
    const result = verdict(await classify(image), threshold);
    result.inference_ms = Date.now() - started;
    console.log(`check nsfw=${result.nsfw} score=${result.nsfw_score} ms=${result.inference_ms}`);
    return send(res, 200, result);
  } catch (error) {
    if (error.name === "TooLarge") return send(res, 413, { error: error.message });
    if (error.name === "InvalidImage") return send(res, 400, { error: error.message });
    console.error(error);
    return send(res, 500, { error: "Detection failed" });
  }
};
