import { readFile, writeFile, mkdir, readdir } from "node:fs/promises";
import { createHash } from "node:crypto";

const read = (name) => readFile(name, "utf8");
const script = (await read("dist/app.js")).replace(/<\/script/gi, "<\\/script");
let css = await read("dist/app.css");
for (const asset of await readdir("dist/assets")) {
  const encoded = (await readFile("dist/assets/" + asset)).toString("base64");
  css = css.replaceAll(
    "./assets/" + asset,
    "data:font/woff2;base64," + encoded,
  );
}
const notices = (await read("dist/THIRD_PARTY_NOTICES.txt"))
  .replaceAll("&", "&amp;")
  .replaceAll("<", "&lt;");
const icon = (await readFile("dist/icon.svg")).toString("base64");
const hash = createHash("sha256").update(script).digest("base64");
const csp =
  "default-src 'none'; script-src 'sha256-" +
  hash +
  "'; style-src 'unsafe-inline'; font-src data:; img-src data:; form-action 'none'; base-uri 'none'";
const html = (await read("dist/index.html"))
  .replace(
    /<meta charset="utf-8"\s*\/?>/,
    '<meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="' +
      csp +
      '">',
  )
  .replace("./icon.svg", "data:image/svg+xml;base64," + icon)
  .replace(
    /<link rel="stylesheet" href="\.\/app\.css"\s*\/?>/,
    () => "<style>" + css + "</style>",
  )
  .replace(/^[ \t]*<script src="\.\/app\.js" defer><\/script>/m, "")
  .replace(
    "</body>",
    () =>
      "<template id=third-party-notices><pre>" +
      notices +
      "</pre></template><script>" +
      script +
      "</script></body>",
  );
await mkdir("demo", { recursive: true });
await writeFile("demo/index.html", html);
