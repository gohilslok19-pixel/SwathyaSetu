import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const distDir = path.join(__dirname, "dist");
fs.mkdirSync(distDir, { recursive: true });

await build({
  entryPoints: [path.join(__dirname, "src/main.tsx")],
  bundle: true,
  minify: true,
  format: "esm",
  target: ["es2020"],
  outfile: path.join(distDir, "app.js"),
  define: {
    "process.env.NODE_ENV": '"production"',
  },
  loader: {
    ".png": "file",
    ".css": "css",
  },
});

fs.cpSync(path.join(__dirname, "public/drawables"), path.join(distDir, "drawables"), {
  recursive: true,
});

const html = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
    <title>SwasthSetu — ASHA Mobile App</title>
    <link rel="icon" type="image/png" href="/drawables/swasthyasetu_emblem_logo.png" />
    <link rel="stylesheet" href="/app.css" />
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/app.js"></script>
  </body>
</html>
`;
fs.writeFileSync(path.join(distDir, "index.html"), html, "utf8");
console.log("Built SwasthSetu ASHA Phone Web App cleanly into dist/");
