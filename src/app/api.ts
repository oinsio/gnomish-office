import type { IncomingMessage, ServerResponse } from "node:http";
import { text } from "node:stream/consumers";
import { z } from "zod";
import type { FactoryDiscovery } from "../observation/discovery.ts";
import { streamEvents } from "./connection/event-stream.ts";
import { CacheControl, ContentType, HttpHeader, HttpMethod, HttpStatus } from "./http.ts";
import { healthAnswer } from "./launch/address-occupant.ts";
import { ApiAddress, folderPathParameter, officeAddress } from "./office-address.ts";

const placeRequestSchema = z.object({ path: z.string() });

/** Путь из тела запроса. Если тело не похоже на просьбу о месте поиска, возвращает `undefined`. */
function readRequestedPath(body: string): string | undefined {
  try {
    return placeRequestSchema.parse(JSON.parse(body)).path;
  } catch {
    return undefined;
  }
}

function sendJson(response: ServerResponse, json: string) {
  response.writeHead(HttpStatus.ok, {
    [HttpHeader.contentType]: ContentType.json,
    [HttpHeader.cacheControl]: CacheControl.never,
  });
  response.end(json);
}

async function changePlaces(
  change: (path: string) => Promise<unknown>,
  request: IncomingMessage,
  response: ServerResponse,
) {
  const path = readRequestedPath(await text(request));
  if (path === undefined) response.writeHead(HttpStatus.badRequest).end();
  else sendJson(response, JSON.stringify(await change(path)));
}

type Answer = (
  discovery: FactoryDiscovery,
  request: IncomingMessage,
  response: ServerResponse,
) => void | Promise<void>;

async function answerFolder(
  discovery: FactoryDiscovery,
  request: IncomingMessage,
  response: ServerResponse,
) {
  const path = readUrl(request).searchParams.get(folderPathParameter) ?? undefined;
  sendJson(response, JSON.stringify(await discovery.openFolder(path)));
}

/** Всё, о чём страница может просить приложение. Новая просьба добавляется строкой здесь. */
const answers: Record<string, Answer> = {
  [`${HttpMethod.get} ${ApiAddress.health}`]: (_discovery, _request, response) =>
    sendJson(response, healthAnswer),
  [`${HttpMethod.get} ${ApiAddress.events}`]: (discovery, _request, response) =>
    streamEvents(discovery, response),
  [`${HttpMethod.get} ${ApiAddress.folders}`]: answerFolder,
  [`${HttpMethod.post} ${ApiAddress.searchPlaces}`]: ({ addPlace }, request, response) =>
    changePlaces(addPlace, request, response),
  [`${HttpMethod.delete} ${ApiAddress.searchPlaces}`]: ({ removePlace }, request, response) =>
    changePlaces(removePlace, request, response),
};

/** Порт здесь не важен: из адреса нужны только путь и параметры. */
const readUrl = ({ url = "" }: IncomingMessage) => new URL(url, officeAddress(0));

/** Отвечает на просьбу страницы. */
export async function answerApi(
  discovery: FactoryDiscovery,
  request: IncomingMessage,
  response: ServerResponse,
): Promise<void> {
  const answer = answers[`${request.method} ${readUrl(request).pathname}`];
  if (answer) await answer(discovery, request, response);
  else response.writeHead(HttpStatus.notFound).end();
}
