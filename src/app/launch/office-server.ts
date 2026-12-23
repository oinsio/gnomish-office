import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import { join } from "node:path";
import type { FactoryDiscovery } from "../../observation/discovery.ts";
import { answerApi } from "../api.ts";
import { createBuiltPage } from "./built-page.ts";
import { isRequestAllowed } from "./request-guard.ts";

type PageAnswer = (
  address: string,
  request: IncomingMessage,
  response: ServerResponse,
) => void | Promise<void>;

async function preparePage(root: string, server: Server, isDevelopment: boolean) {
  if (isDevelopment) {
    const { createDevelopmentPage } = await import("./development-page.ts");
    return createDevelopmentPage(root, server);
  }
  const answerPage = await createBuiltPage(join(root, "dist/page"));
  const answer: PageAnswer = (address, _request, response) => answerPage(address, response);
  return answer;
}

/** Сервер приложения. Каждый запрос сначала проходит проверку, откуда он пришёл. */
export async function createOfficeServer(
  discovery: FactoryDiscovery,
  { port, root, isDevelopment }: { port: number; root: string; isDevelopment: boolean },
): Promise<Server> {
  const server = createServer();
  const answerPage: PageAnswer = await preparePage(root, server, isDevelopment);

  async function answer(request: IncomingMessage, response: ServerResponse) {
    if (!isRequestAllowed(request, port)) {
      response.writeHead(403).end();
      return;
    }
    // Чужой сайт не сможет показать нашу страницу внутри своей и подставить нажатие человека.
    response.setHeader("content-security-policy", "frame-ancestors 'none'");
    response.setHeader("x-content-type-options", "nosniff");
    const { pathname } = new URL(request.url ?? "/", `http://127.0.0.1:${port}`);
    if (pathname.startsWith("/api/")) await answerApi(discovery, request, response);
    else await answerPage(pathname, request, response);
  }

  server.on("request", (request, response) => {
    answer(request, response).catch((error: unknown) => {
      process.stderr.write(`${request.method} ${request.url}: ${String(error)}\n`);
      if (!response.headersSent) response.writeHead(500);
      response.end();
    });
  });
  return server;
}

/** Занимает порт. Если система отказала, возвращает её код ошибки. */
export function listen(server: Server, port: number): Promise<string | undefined> {
  const { promise, resolve } = Promise.withResolvers<string | undefined>();
  server.once("error", (error) => resolve("code" in error ? String(error.code) : error.message));
  server.listen(port, "127.0.0.1", () => resolve(undefined));
  return promise;
}
