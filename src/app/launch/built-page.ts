import { createReadStream } from "node:fs";
import { readdir } from "node:fs/promises";
import type { ServerResponse } from "node:http";
import { extname, join, relative, sep } from "node:path";

const contentTypes: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
};

/** Адреса, по которым открывается сама страница. Что показать, решает она. */
export const pageAddresses = ["/", "/settings"];

/** Отдаёт готовую сборку. Адреса файлов известны заранее, поэтому ничего лишнего прочитать нельзя. */
export async function createBuiltPage(folder: string) {
  const files = new Map(pageAddresses.map((address) => [address, join(folder, "index.html")]));
  for (const entry of await readdir(folder, { recursive: true, withFileTypes: true })) {
    if (!entry.isFile()) continue;
    const file = join(entry.parentPath, entry.name);
    files.set(`/${relative(folder, file).split(sep).join("/")}`, file);
  }
  return (address: string, response: ServerResponse) => {
    const file = files.get(address);
    if (!file) {
      response.writeHead(404).end();
      return;
    }
    const contentType = contentTypes[extname(file)] ?? "application/octet-stream";
    // Без этого браузер показал бы прежнюю страницу после выхода новой версии.
    response.writeHead(200, { "content-type": contentType, "cache-control": "no-cache" });
    createReadStream(file).pipe(response);
  };
}
