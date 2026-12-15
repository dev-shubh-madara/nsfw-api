const test = require("node:test");
const assert = require("node:assert");
const http = require("node:http");
const { PassThrough } = require("node:stream");
const sharp = require("sharp");
const check = require("../api/check");
const { verdict } = require("../lib/detector");

const KEY = "test-key-0123456789abcdef";

async function call(body, headers = {}, method = "POST") {
  const server = http.createServer(check);
  await new Promise((resolve) => server.listen(0, resolve));
  try {
    const response = await fetch(`http://127.0.0.1:${server.address().port}/`, {
      method,
      headers: { "content-type": "application/octet-stream", ...headers },
      body: method === "POST" ? body : undefined,
    });
    return [response.status, await response.json()];
  } finally {
    server.close();
  }
}

const picture = (format) =>
  sharp({ create: { width: 320, height: 240, channels: 3, background: "#3a7bd5" } })[format]().toBuffer();

test("stays closed until a key is configured", async () => {
  delete process.env.API_KEY;
  assert.equal((await call("x", { "x-api-key": "" }))[0], 503);
});

test("rejects a wrong key and other methods", async () => {
  process.env.API_KEY = KEY;
  assert.equal((await call("x"))[0], 401);
  assert.equal((await call("x", { "x-api-key": "nope" }))[0], 401);
  assert.equal((await call(null, {}, "GET"))[0], 405);
});

test("rejects empty, broken and oversized uploads", async () => {
  process.env.API_KEY = KEY;
  const auth = { "x-api-key": KEY };
  assert.equal((await call("", auth))[0], 400);
  assert.equal((await call("this is not an image", auth))[0], 400);
  assert.equal((await call(Buffer.alloc(4 * 1024 * 1024 + 1), auth))[0], 413);
});

test("scores plain pictures as safe in jpeg, png, webp and gif", async () => {
  process.env.API_KEY = KEY;
  for (const format of ["jpeg", "png", "webp", "gif"]) {
    const [status, result] = await call(await picture(format), { authorization: `Bearer ${KEY}` });
    assert.equal(status, 200, format);
    assert.equal(result.nsfw, false, format);
    assert.deepEqual(Object.keys(result.scores).sort(), ["drawing", "hentai", "neutral", "porn", "sexy"]);
  }
});

test("accepts a multipart upload", async () => {
  process.env.API_KEY = KEY;
  const form = new FormData();
  form.set("file", new Blob([await picture("jpeg")]), "a.jpg");
  const request = new Response(form);
  const [status] = await call(Buffer.from(await request.arrayBuffer()), {
    "x-api-key": KEY,
    "content-type": request.headers.get("content-type"),
  });
  assert.equal(status, 200);
});

test("reads a body that is replayed only to data and end listeners", async () => {
  process.env.API_KEY = KEY;
  const image = await picture("png");
  const replay = new PassThrough();
  const req = new PassThrough(); // already drained, like a request on Vercel
  req.resume();
  req.end();
  const on = req.on.bind(req);
  req.on = (name, listener) => (name === "data" || name === "end" ? (replay.on(name, listener), req) : on(name, listener));
  Object.assign(req, { method: "POST", headers: { "x-api-key": KEY, "content-type": "image/png" } });
  replay.end(image);

  const status = await new Promise((resolve) => {
    const res = { setHeader() {}, end() { resolve(this.statusCode); } };
    check(req, res);
  });
  assert.equal(status, 200);
});

test("blocks on porn plus hentai, not on sexy alone", () => {
  const base = { drawing: 0, hentai: 0, neutral: 0, porn: 0, sexy: 0 };
  assert.equal(verdict({ ...base, porn: 0.5, hentai: 0.3, neutral: 0.2 }, 0.7).nsfw, true);
  assert.equal(verdict({ ...base, sexy: 0.99, neutral: 0.01 }, 0.7).nsfw, false);
});

test("people can make their own keys, which work until revoked or signup closes", async () => {
  process.env.API_KEY = KEY;
  delete process.env.ALLOW_SIGNUP;
  delete process.env.REVOKED_KEYS;
  const server = http.createServer(require("../api/keys"));
  await new Promise((resolve) => server.listen(0, resolve));
  const make = async () => {
    const response = await fetch(`http://127.0.0.1:${server.address().port}/`, { method: "POST" });
    return [response.status, await response.json()];
  };
  try {
    const [status, mine] = await make();
    assert.equal(status, 200);
    const [, other] = await make();
    assert.notEqual(mine.key, other.key);
    const image = await picture("jpeg");
    assert.equal((await call(image, { "x-api-key": mine.key }))[0], 200);
    assert.equal((await call(image, { "x-api-key": mine.key.slice(0, -1) + "0" }))[0], 401);
    assert.equal((await call(image, { "x-api-key": "nk_000000000000_" + "0".repeat(32) }))[0], 401);
    process.env.REVOKED_KEYS = `x, ${mine.id}`;
    assert.equal((await call(image, { "x-api-key": mine.key }))[0], 401);
    assert.equal((await call(image, { "x-api-key": other.key }))[0], 200);
    process.env.API_KEY = "a-different-owner-key-0123456789";
    delete process.env.REVOKED_KEYS;
    assert.equal((await call(image, { "x-api-key": other.key }))[0], 401); // rotating the owner key ends all keys
    process.env.API_KEY = KEY;
    process.env.ALLOW_SIGNUP = "off";
    assert.equal((await make())[0], 403);
    assert.equal((await call(image, { "x-api-key": other.key }))[0], 200); // existing keys keep working
  } finally {
    server.close();
    delete process.env.ALLOW_SIGNUP;
  }
});
