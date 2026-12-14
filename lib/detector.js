// Image classifier built on NSFWJS (MobileNetV2, mid size). Runs on CPU, no outside API.
const path = require("node:path");
const tf = require("@tensorflow/tfjs");
const wasm = require("@tensorflow/tfjs-backend-wasm");
const sharp = require("sharp");
const nsfwjs = require("nsfwjs/core");
const { MobileNetV2MidModel } = require("nsfwjs/models/mobilenet_v2_mid");

const SIZE = 224;
let loading;

function loadModel() {
  loading ||= (async () => {
    const dist = path.dirname(require.resolve("@tensorflow/tfjs-backend-wasm"));
    wasm.setWasmPaths(dist + path.sep);
    await tf.setBackend("wasm");
    await tf.ready();
    return nsfwjs.load("MobileNetV2Mid", { modelDefinitions: [MobileNetV2MidModel] });
  })().catch((error) => {
    loading = undefined; // try again on the next request
    throw error;
  });
  return loading;
}

// JPEG, PNG, WebP (stickers) and GIF (first frame). Throws InvalidImage for anything else.
async function decode(buffer) {
  try {
    return await sharp(buffer, { limitInputPixels: 40_000_000 })
      .rotate()
      .flatten({ background: "#ffffff" })
      .toColourspace("srgb")
      .resize(SIZE, SIZE, { fit: "fill" })
      .raw()
      .toBuffer();
  } catch {
    throw Object.assign(new Error("Not a readable image"), { name: "InvalidImage" });
  }
}

async function classify(buffer) {
  const pixels = await decode(buffer);
  const model = await loadModel();
  const image = tf.tensor3d(new Uint8Array(pixels), [SIZE, SIZE, 3], "int32");
  try {
    const predictions = await model.classify(image, 5);
    return Object.fromEntries(predictions.map((p) => [p.className.toLowerCase(), p.probability]));
  } finally {
    image.dispose();
  }
}

// "sexy" (swimwear, cleavage and so on) is reported but does not block on its own.
function verdict(scores, threshold) {
  const nsfwScore = scores.porn + scores.hentai;
  const label = Object.entries(scores).sort((a, b) => b[1] - a[1])[0][0];
  const round = (n) => Math.round(n * 1000) / 1000;
  return {
    nsfw: nsfwScore >= threshold,
    label,
    sfw_score: round(Math.max(0, 1 - nsfwScore)),
    nsfw_score: round(Math.min(1, nsfwScore)),
    scores: Object.fromEntries(Object.entries(scores).map(([name, value]) => [name, round(value)])),
  };
}

module.exports = { classify, verdict, loadModel };
