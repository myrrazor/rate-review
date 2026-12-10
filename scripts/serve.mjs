import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { extname } from "node:path";
const root = fileURLToPath(new URL("../dist/", import.meta.url));
const types = {
  ".txt": "text/plain; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".woff2": "font/woff2",
  ".csv": "text/csv; charset=utf-8",
  ".svg": "image/svg+xml",
};
const port = Number(process.env.PORT ?? 4312);
const server = createServer(async (req, res) => {
  const pathname = (req.url ?? "").split("?")[0];
  const file = pathname === "/" ? "index.html" : pathname.slice(1);
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "no-referrer");
  res.setHeader("Cache-Control", "no-store");
  res.setHeader(
    "Content-Security-Policy",
    "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self'; form-action 'none'; base-uri 'none'; frame-ancestors 'none'",
  );
  if (!["GET", "HEAD"].includes(req.method ?? "")) {
    res.writeHead(405, { Allow: "GET, HEAD" }).end();
    return;
  }
  if (
    !/^(index\.html|THIRD_PARTY_NOTICES\.txt|app\.(?:css|js)|icon\.svg|checkout\.csv|assets\/[a-zA-Z0-9_-]+\.woff2)$/.test(
      file,
    )
  ) {
    res.writeHead(404).end();
    return;
  }
  try {
    const body = await readFile(root + file);
    res
      .writeHead(200, {
        "Content-Type": types[extname(file)],
        "Content-Length": body.length,
      })
      .end(req.method === "HEAD" ? undefined : body);
  } catch {
    res.writeHead(404).end();
  }
});
server.listen(port, "127.0.0.1", () =>
  console.log("Rate Review is ready at http://127.0.0.1:" + server.address().port),
);
