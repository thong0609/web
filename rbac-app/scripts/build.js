const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
fs.mkdirSync(path.join(root, "public"), { recursive: true });
fs.copyFileSync(path.join(root, "frontend/index.html"), path.join(root, "public/index.html"));
console.log("Frontend copied to public/index.html");
