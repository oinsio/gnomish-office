import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import { join } from "node:path";
import type { Observation } from "../../observation/observation.ts";
import { answerApi, type Office } from "../api.ts";
import { createPageConnections } from "../connection/page-connections.ts";
import { HttpHeader, HttpStatus } from "../http.ts";
import { isApiAddress, officeAddress, ownHost } from "../office-address.ts";
import { createBuiltPage } from "./built-page.ts";
import { isRequestAllowed } from "./request-guard.ts";

/** Чужой сайт не сможет показать нашу страницу внутри своей и подставить нажатие человека. */
const protectiveHeaders = new Map([
  [HttpHeader.contentSecurityPolicy, "frame-ancestors 'none'"],
  [HttpHeader.contentTypeOptions, "nosniff"],
]);

const builtPageFolder = "dist/page";

type PageAnswer = (
  address: string,
  request: IncomingMessage,
  response: ServerResponse,
) => void | Promise<void>;

async function preparePage(
  root: string,
  server: Server,
  isDevelopment: boolean,
): Promise<PageAnswer> {
  if (!isDevelopment) return createBuiltPage(join(root, builtPageFolder));
  // Vite есть только у разработчика, поэтому в готовом пакете этот файл не загружаем.
  const { createDevelopmentPage } = await import("./development-page.ts");
  return createDevelopmentPage(root, server);
}

/** Сбой одного запроса не должен остановить приложение. */
function reportFailure(error: unknown, request: IncomingMessage, response: ServerResponse) {
  process.stderr.write(`${request.method} ${request.url}: ${String(error)}\n`);
  if (!response.headersSent) response.writeHead(HttpStatus.serverError);
  response.end();
}

/** Сервер приложения. Каждый запрос сначала проходит проверку, откуда он пришёл. */
export async function createOfficeServer(
  observation: Observation,
  { port, root, isDevelopment }: { port: number; root: string; isDevelopment: boolean },
): Promise<Server> {
  const server = createServer();
  const office: Office = { observation, connections: createPageConnections() };
  const answerPage = await preparePage(root, server, isDevelopment);

  async function answer(request: IncomingMessage, response: ServerResponse) {
    if (!isRequestAllowed(request, port)) {
      response.writeHead(HttpStatus.forbidden).end();
      return;
    }
    response.setHeaders(protectiveHeaders);
    const { pathname } = new URL(request.url ?? "", officeAddress(port));
    if (isApiAddress(pathname)) await answerApi(office, request, response);
    else await answerPage(pathname, request, response);
  }

  server.on("request", (request, response) => {
    answer(request, response).catch((error) => reportFailure(error, request, response));
  });
  return server;
}

/** Занимает порт. Если система отказала, возвращает её код ошибки. */
export function listen(server: Server, port: number): Promise<string | undefined> {
  const { promise, resolve } = Promise.withResolvers<string | undefined>();
  server.once("error", (error) => resolve("code" in error ? String(error.code) : error.message));
  server.listen(port, ownHost, () => resolve(undefined));
  return promise;
}
