// Anyone can get their own key. Keys are signed with API_KEY, so nothing has to be stored:
// a key is "nk_<id>_<signature>" and is valid when the signature matches its id.
const crypto = require("node:crypto");

const sign = (id) => crypto.createHmac("sha256", process.env.API_KEY || "").update(`key:${id}`).digest("hex").slice(0, 32);
const same = (a, b) => a.length === b.length && crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));

function create() {
  const id = crypto.randomBytes(6).toString("hex");
  return { id, key: `nk_${id}_${sign(id)}` };
}

// Returns the key's id when it is a valid, not revoked, signed key. Otherwise null.
function verify(given) {
  const match = /^nk_([0-9a-f]{12})_([0-9a-f]{32})$/.exec(given);
  if (!match || !same(match[2], sign(match[1]))) return null;
  const revoked = (process.env.REVOKED_KEYS || "").split(",").map((s) => s.trim());
  return revoked.includes(match[1]) ? null : match[1];
}

module.exports = { create, verify };
