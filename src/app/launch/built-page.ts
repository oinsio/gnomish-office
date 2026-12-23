import { createReadStream } from "node:fs";
import { readdir } from "node:fs/promises";
import type { ServerResponse } from "node:http";
import { extname, join, relative, sep } from "node:path";
import { PageAddress } from "../../ui/page-addresses.ts";
import { CacheControl, ContentType, HttpHeader, HttpStatus } from "../http.ts";

const contentTypes: Record<string, string> = {
  ".html": ContentType.html,
  ".js": ContentType.javascript,
  ".css": ContentType.css,
};

/** Адреса, по которым открывается сама страница. Что показать, решает она. */
export const pageAddresses: readonly string[] = Object.values(PageAddress);

export const pageFileName = "index.html";

/** Отдаёт готовую сборку. Адреса файлов известны заранее, поэтому ничего лишнего прочитать нельзя. */
export async function createBuiltPage(folder: string) {
  const files = new Map(pageAddresses.map((address) => [address, join(folder, pageFileName)]));
  for (const entry of await readdir(folder, { recursive: true, withFileTypes: true })) {
    if (!entry.isFile()) continue;
    const file = join(entry.parentPath, entry.name);
    files.set(`/${relative(folder, file).split(sep).join("/")}`, file);
  }
  return (address: string, response: ServerResponse) => {
    const file = files.get(address);
    if (!file) {
      response.writeHead(HttpStatus.notFound).end();
      return;
    }
    const contentType = contentTypes[extname(file)] ?? ContentType.unknown;
    // Без этого браузер показал бы прежнюю страницу после выхода новой версии.
    response.writeHead(HttpStatus.ok, {
      [HttpHeader.contentType]: contentType,
      [HttpHeader.cacheControl]: CacheControl.checkEveryTime,
    });
    createReadStream(file).pipe(response);
  };
}
