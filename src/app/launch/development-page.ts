import { readFile } from "node:fs/promises";
import type { IncomingMessage, Server, ServerResponse } from "node:http";
import { join } from "node:path";
import { ContentType, HttpHeader, HttpStatus } from "../http.ts";
import { pageAddresses, pageFileName } from "./built-page.ts";

/** Отдаёт страницу из исходного кода. Vite работает внутри нашего сервера, поэтому адрес тот же. */
export async function createDevelopmentPage(root: string, server: Server) {
  const { createServer } = await import("vite");
  const vite = await createServer({
    configFile: join(root, "vite.config.ts"),
    appType: "custom",
    server: { middlewareMode: true, ws: { server } },
  });
  return async (address: string, request: IncomingMessage, response: ServerResponse) => {
    if (!pageAddresses.includes(address)) {
      vite.middlewares(request, response, () => response.writeHead(HttpStatus.notFound).end());
      return;
    }
    const template = await readFile(join(root, "src/app", pageFileName), "utf8");
    const page = await vite.transformIndexHtml(address, template);
    response.writeHead(HttpStatus.ok, { [HttpHeader.contentType]: ContentType.html }).end(page);
  };
}
