import { createReadStream } from "node:fs";
import { readdir } from "node:fs/promises";
import type { IncomingMessage, ServerResponse } from "node:http";
import { extname, join, relative, sep } from "node:path";
import { PageAddress } from "../../ui/page-addresses.ts";
import { CacheControl, ContentType, HttpHeader, HttpStatus } from "../http.ts";

const contentTypes: Record<string, string> = {
  ".html": ContentType.html,
  ".js": ContentType.javascript,
  ".css": ContentType.css,
  ".glb": ContentType.model,
};

/** Адреса, по которым открывается сама страница. Что показать, решает она. */
export const pageAddresses: readonly string[] = Object.values(PageAddress);

export const pageFileName = "index.html";

/** Файлы сборки по их адресам на сайте. */
async function findBuiltFiles(folder: string): Promise<Map<string, string>> {
  const entries = await readdir(folder, { recursive: true, withFileTypes: true });
  const files = entries
    .filter((entry) => entry.isFile())
    .map((entry) => join(entry.parentPath, entry.name));
  return new Map(files.map((file) => [toSiteAddress(relative(folder, file)), file]));
}

/** В Windows части пути разделяет обратная черта, а в адресе сайта всегда обычная. */
const toSiteAddress = (path: string) => `/${path.split(sep).join("/")}`;

/** Отдаёт готовую сборку. Адреса файлов известны заранее, поэтому ничего лишнего прочитать нельзя. */
export async function createBuiltPage(folder: string) {
  const files = await findBuiltFiles(folder);
  for (const address of pageAddresses) files.set(address, join(folder, pageFileName));

  return (address: string, _request: IncomingMessage, response: ServerResponse) => {
    const file = files.get(address);
    if (file) sendFile(file, response);
    else response.writeHead(HttpStatus.notFound).end();
  };
}

function sendFile(file: string, response: ServerResponse) {
  response.writeHead(HttpStatus.ok, {
    [HttpHeader.contentType]: contentTypes[extname(file)] ?? ContentType.unknown,
    // Без этого браузер показал бы прежнюю страницу после выхода новой версии.
    [HttpHeader.cacheControl]: CacheControl.checkEveryTime,
  });
  createReadStream(file).pipe(response);
}
