import { readFileSync, readdirSync } from "node:fs";
import { gzipSync } from "node:zlib";
const html = readFileSync("dist/index.html", "utf8");
let initial = 0;
for (const asset of readdirSync("dist/assets").filter((n) =>
  n.endsWith(".js"),
)) {
  const bytes = gzipSync(readFileSync("dist/assets/" + asset)).length;
  if (html.includes(asset)) initial += bytes;
  console.info(asset, bytes);
}
console.info("Initial gzip bytes", initial);
if (!initial || initial > 200000) process.exitCode = 1;
