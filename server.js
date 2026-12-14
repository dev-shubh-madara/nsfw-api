// Local run: API_KEY=... node server.js
const http = require("node:http");
const check = require("./api/check");
const index = require("./api/index");

const port = Number(process.env.PORT) || 8000;
http
  .createServer((req, res) => (req.url.replace(/^\/api/, "").startsWith("/check") ? check : index)(req, res))
  .listen(port, () => console.log(`NSFW API on http://127.0.0.1:${port}`));
