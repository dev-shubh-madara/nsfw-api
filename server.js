// Local run: API_KEY=... node server.js
const http = require("node:http");
const check = require("./api/check");
const index = require("./api/index");
const keys = require("./api/keys");

const port = Number(process.env.PORT) || 8000;
http
  .createServer((req, res) => {
    const path = req.url.replace(/^\/api/, "");
    (path.startsWith("/check") ? check : path.startsWith("/keys") ? keys : index)(req, res);
  })
  .listen(port, () => console.log(`NSFW API on http://127.0.0.1:${port}`));
