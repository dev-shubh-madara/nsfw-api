const { send } = require("../lib/http");

module.exports = (req, res) =>
  send(res, 200, {
    status: "ok",
    model: "nsfwjs MobileNetV2 (mid)",
    configured: (process.env.API_KEY || "").length >= 16,
    usage: "POST /check with header x-api-key and the image as the body",
  });
