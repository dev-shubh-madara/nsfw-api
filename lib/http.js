const crypto = require("node:crypto");
const keys = require("./keys");

const MAX_BYTES = 4 * 1024 * 1024; // Vercel rejects bodies above 4.5 MB

const hash = (text) => crypto.createHash("sha256").update(text).digest();

function send(res, status, body) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json");
  res.setHeader("Cache-Control", "no-store");
  res.end(JSON.stringify(body));
}

// The API stays closed until API_KEY is set to something long enough.
// The owner key is API_KEY itself. Other people use keys made by POST /keys.
function checkKey(req) {
  const expected = process.env.API_KEY || "";
  if (expected.length < 16) return 503;
  const bearer = /^Bearer (.+)$/.exec(req.headers.authorization || "");
  const given = String(req.headers["x-api-key"] || (bearer && bearer[1]) || "");
  if (crypto.timingSafeEqual(hash(given), hash(expected))) return 200;
  return keys.verify(given) ? 200 : 401;
}

// Uses data/end events: Vercel reads the body before the handler runs and replays it
// only to these listeners, so "for await (const chunk of req)" gets nothing there.
function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on("data", (chunk) => {
      size += chunk.length;
      if (size <= MAX_BYTES) chunks.push(chunk);
    });
    req.on("end", () => {
      if (size <= MAX_BYTES) return resolve(Buffer.concat(chunks));
      reject(Object.assign(new Error("Image is larger than 4 MB"), { name: "TooLarge" }));
    });
    req.on("error", reject);
  });
}

// Accepts the raw image as the body, or a multipart form with a "file" field.
async function readImage(req) {
  const body = await readBody(req);
  const type = req.headers["content-type"] || "";
  if (!type.startsWith("multipart/form-data")) return body;
  const form = await new Response(body, { headers: { "content-type": type } }).formData().catch(() => null);
  const file = form && form.get("file");
  return file && typeof file !== "string" ? Buffer.from(await file.arrayBuffer()) : Buffer.alloc(0);
}

module.exports = { send, checkKey, readImage };
