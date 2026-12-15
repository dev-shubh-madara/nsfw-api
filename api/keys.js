const keys = require("../lib/keys");
const { send } = require("../lib/http");

// POST /keys gives out a new key. Set ALLOW_SIGNUP=off to close this.
module.exports = (req, res) => {
  if (req.method !== "POST") return send(res, 405, { error: "Use POST" });
  if ((process.env.API_KEY || "").length < 16) return send(res, 503, { error: "API_KEY is not set on the server" });
  if ((process.env.ALLOW_SIGNUP || "on").toLowerCase() === "off") return send(res, 403, { error: "New keys are closed" });
  const { id, key } = keys.create();
  console.log(`new key ${id}`);
  return send(res, 200, { key, id, use: "Send it as the x-api-key header to POST /check" });
};
