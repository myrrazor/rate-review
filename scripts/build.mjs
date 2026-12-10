import { build } from "esbuild";
import { mkdir, copyFile, readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
process.chdir(fileURLToPath(new URL("..", import.meta.url)));
await mkdir("dist", { recursive: true });
await build({
  entryPoints: { app: "src/App.tsx" },
  outdir: "dist",
  bundle: true,
  minify: true,
  target: "es2022",
  platform: "browser",
  assetNames: "assets/[name]-[hash]",
  loader: { ".csv": "text", ".woff2": "file" },
  define: { "process.env.NODE_ENV": '"production"' },
  legalComments: "eof",
});
await Promise.all(
  [
    ["app/index.html", "dist/index.html"],
    ["app/icon.svg", "dist/icon.svg"],
    ["examples/checkout.csv", "dist/checkout.csv"],
  ].map(([from, to]) => copyFile(from, to)),
);

const shipped = [
  "react",
  "react-dom",
  "scheduler",
  "@fontsource-variable/dm-sans",
  "@fontsource/ibm-plex-mono",
];
const licenses = await Promise.all(
  shipped.map(
    async (name) =>
      name +
      "\n" +
      (await readFile("node_modules/" + name + "/LICENSE", "utf8")),
  ),
);
await writeFile("dist/THIRD_PARTY_NOTICES.txt", licenses.join("\n\n"));
