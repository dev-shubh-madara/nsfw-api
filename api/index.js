const { send } = require("../lib/http");

const PAGE = `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>NSFW API</title><style>body{background:#050506;color:#f4f4f6;font:16px/1.5 system-ui;max-width:560px;margin:40px auto;padding:0 16px}
button{background:#f4f4f6;color:#0b0b0c;border:0;border-radius:12px;padding:12px 18px;font:600 15px system-ui;cursor:pointer}
code{display:block;word-break:break-all;background:#101012;border:1px solid #26262a;border-radius:12px;padding:12px;margin:12px 0}
p{color:#9b9ba1}</style><h1>NSFW API</h1><p>Get your own key and use it in your bot. Save it somewhere safe, it is shown once.</p>
<button id="b">Get my key</button><code id="k" hidden></code><p id="m"></p>
<script>b.onclick=async()=>{const r=await fetch("/keys",{method:"POST"}),j=await r.json();
if(j.key){k.hidden=false;k.textContent=j.key;m.textContent="Send it as the x-api-key header to POST /check."}else m.textContent=j.error}</script>`;

module.exports = (req, res) => {
  if ((req.headers.accept || "").includes("text/html")) {
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    res.setHeader("Cache-Control", "no-store");
    return res.end(PAGE);
  }
  return send(res, 200, {
    status: "ok",
    model: "nsfwjs MobileNetV2 (mid)",
    configured: (process.env.API_KEY || "").length >= 16,
    signup: (process.env.ALLOW_SIGNUP || "on").toLowerCase() !== "off",
    usage: "POST /keys for your own key, then POST /check with header x-api-key and the image as the body",
  });
};
