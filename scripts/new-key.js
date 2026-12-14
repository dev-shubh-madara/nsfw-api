// Prints a new random API key. Keep it out of git.
console.log(require("node:crypto").randomBytes(32).toString("hex"));
