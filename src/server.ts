import { resolve, sep } from "node:path";

const root = import.meta.dir;
const port = Number(process.env.HUSHWAVE_PORT ?? 4173);
const hostname = "127.0.0.1";

const server = Bun.serve({
  hostname,
  port,
  async fetch(request) {
    const url = new URL(request.url);
    let pathname: string;
    try {
      pathname = decodeURIComponent(url.pathname);
    } catch {
      return new Response("Bad request", { status: 400 });
    }
    if (pathname.endsWith("/")) pathname += "index.html";
    const filePath = resolve(root, "." + pathname);
    if (filePath !== root && !filePath.startsWith(root + sep)) {
      return new Response("Not found", { status: 404 });
    }
    const file = Bun.file(filePath);
    if (!(await file.exists())) {
      return new Response("Not found", { status: 404 });
    }
    return new Response(file);
  },
});

console.log(`HUSHWAVE running at http://${hostname}:${server.port}`);
