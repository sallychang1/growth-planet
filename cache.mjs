import { readdirSync, writeFileSync, readFileSync } from "node:fs";
import { createHash } from "node:crypto";
const files = readdirSync("dist", { recursive: true, withFileTypes: true })
  .filter((v) => v.isFile() && v.name !== "sw.js")
  .map(
    (v) =>
      "./" +
      v.parentPath.replaceAll("\\", "/").slice(4).replace(/^\//, "") +
      (v.parentPath === "dist" ? "" : "/") +
      v.name,
  );
const hash = createHash("sha256");
const worker = readFileSync("worker.js", "utf8");
hash.update(worker);
for (const f of files) hash.update(f).update(readFileSync("dist/" + f));
writeFileSync(
  "dist/sw.js",
  "const version=" +
    JSON.stringify(hash.digest("hex").slice(0, 16)) +
    ",files=" +
    JSON.stringify(files) +
    ";\n" +
    worker,
);
