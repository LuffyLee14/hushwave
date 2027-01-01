// Build the self-contained HUSHWAVE page for GitHub Pages.
// Run from the repository root: bun run scripts/build-site.mjs
import { readFile, readdir, unlink, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";

const root = resolve(import.meta.dir, "..");
const srcDir = join(root, "src");
const PART_COUNT = 24;

async function minify(entryName, target) {
  const options = {
    entrypoints: [join(srcDir, entryName)],
    minify: true,
  };
  if (target) options.target = target;
  const result = await Bun.build(options);
  if (!result.success) {
    for (const log of result.logs) console.error(log);
    throw new Error("Could not minify " + entryName);
  }
  const text = await result.outputs[0].text();
  return text.endsWith("\n") ? text.slice(0, -1) : text;
}

const css = await minify("styles.css");
const zipJs = await minify("zip.js", "browser");
const renderJs = await minify("render.js", "browser");
const appJs = await minify("app.js", "browser");
const faviconSvg = (await readFile(join(srcDir, "favicon.svg"), "utf8")).trim();
const faviconUri = "data:image/svg+xml," + encodeURIComponent(faviconSvg);

let html = await readFile(join(srcDir, "index.html"), "utf8");
const faviconTag = '<link rel="icon" type="image/svg+xml" href="./favicon.svg">';
const cssTag = '<link rel="stylesheet" href="./styles.css">';
const scriptTags =
  '<script src="./zip.js"></script>\n' +
  '<script src="./render.js"></script>\n' +
  '<script src="./app.js"></script>';

for (const [name, needle] of [
  ["favicon link", faviconTag],
  ["stylesheet link", cssTag],
  ["script tags", scriptTags],
]) {
  if (!html.includes(needle)) throw new Error("Missing " + name + " in src/index.html");
}

html = html.replace(faviconTag, '<link rel="icon" type="image/svg+xml" href="' + faviconUri + '">');
html = html.replace(cssTag, "<style>" + css + "\n</style>");
html = html.replace(
  scriptTags,
  "<script>" + zipJs + "\n\n" + renderJs + "\n\n" + appJs + "\n</script>"
);

const gzip = Bun.gzipSync(Buffer.from(html, "utf8"), { level: 9 });
const base64 = Buffer.from(gzip).toString("base64");
const partSize = Math.ceil(base64.length / PART_COUNT);

for (const entry of await readdir(root)) {
  if (/^site\.bin\.\d+$/.test(entry)) await unlink(join(root, entry));
}

for (let i = 0; i < PART_COUNT; i++) {
  const chunk = base64.slice(i * partSize, (i + 1) * partSize);
  const lines = chunk.match(/.{1,100}/g) || [""];
  await writeFile(join(root, "site.bin." + i), lines.join("\n") + "\n");
}

const loader = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>HUSHWAVE — Instagram slides for shy electronic artists</title>
<meta name="description" content="Turn your track into Instagram slides in 4:5, 9:16 or 1:1. Add cover art, your own photos and sound. Download one ZIP. Your files stay in your browser.">
<link rel="icon" type="image/svg+xml" href="${faviconUri}">
<style>html,body{margin:0;background:#f4f1e8}#hw-load{min-height:100vh;display:grid;place-items:center;padding:24px;font-family:ui-monospace,monospace;font-size:12px;letter-spacing:.08em;text-transform:uppercase;color:#121310}</style>
</head>
<body>
<div id="hw-load">Loading HUSHWAVE…</div>
<noscript>HUSHWAVE needs JavaScript. Turn it on and reload.</noscript>
<script>
(async function () {
  var loadEl = document.getElementById('hw-load');
  try {
    var names = [];
    for (var n = 0; n < ${PART_COUNT}; n++) names.push("site.bin." + n);
    var parts = await Promise.all(names.map(function (name) {
      return fetch('./' + name).then(function (res) {
        if (!res.ok) throw new Error('Site part not found: ' + name);
        return res.text();
      });
    }));
    var b64 = parts.join('').replace(/\\s+/g, '');
    var binStr = atob(b64);
    var bytes = new Uint8Array(binStr.length);
    for (var i = 0; i < binStr.length; i++) bytes[i] = binStr.charCodeAt(i);
    if (!window.DecompressionStream) throw new Error('This browser cannot unpack the site');
    var stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
    var html = await new Response(stream).text();
    document.open();
    document.write(html);
    document.close();
  } catch (err) {
    if (loadEl) loadEl.textContent = 'HUSHWAVE could not load. Reload the page.';
    console.error(err);
  }
})();
</script>
</body>
</html>
`;

await writeFile(join(root, "index.html"), loader);
console.log(
  "Built index.html and " + PART_COUNT + " bundle parts. HTML " +
  Buffer.byteLength(html) + " bytes, gzip " + gzip.length + " bytes."
);
