// Одноразовая проба. Отдаёт файлы рабочей папки и план цеха по адресу /plan.json?stages=10&limit=100.
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { extname, join, normalize } from "node:path";
import { buildProbePlan } from "./probe-plan.ts";

const root = normalize(join(import.meta.dirname, "../.."));
const port = Number(process.env.PROBE_PORT ?? 5199);
const types: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json",
  ".glb": "model/gltf-binary",
  ".png": "image/png",
};

createServer(async (request, response) => {
  const url = new URL(request.url ?? "/", "http://localhost");
  try {
    if (url.pathname === "/plan.json") {
      const plan = buildProbePlan(Number(url.searchParams.get("stages")), Number(url.searchParams.get("limit")));
      response.writeHead(200, { "content-type": types[".json"] });
      response.end(JSON.stringify(plan));
      return;
    }
    // Записи прогонов лежат вне репозитория, в папке PROBE_DATA.
    const data = process.env.PROBE_DATA;
    const isData = data && url.pathname.startsWith("/data/");
    const base = isData ? normalize(data) : root;
    const file = normalize(join(base, decodeURIComponent(isData ? url.pathname.slice(5) : url.pathname)));
    if (!file.startsWith(base)) throw new Error("outside");
    const body = await readFile(file);
    response.writeHead(200, { "content-type": types[extname(file)] ?? "application/octet-stream" });
    response.end(body);
  } catch {
    response.writeHead(404);
    response.end("not found");
  }
}).listen(port, "127.0.0.1", () => console.log(`probe server http://127.0.0.1:${port}/`));
