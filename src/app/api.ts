import type { IncomingMessage, ServerResponse } from "node:http";
import { text } from "node:stream/consumers";
import { z } from "zod";
import type { FactoryDiscovery } from "../observation/discovery.ts";
import { streamEvents } from "./connection/event-stream.ts";
import { healthAnswer } from "./launch/address-occupant.ts";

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
  response.writeHead(200, { "content-type": "application/json", "cache-control": "no-store" });
  response.end(json);
}

async function changePlaces(
  change: (path: string) => Promise<unknown>,
  request: IncomingMessage,
  response: ServerResponse,
) {
  const path = readRequestedPath(await text(request));
  if (path === undefined) response.writeHead(400).end();
  else sendJson(response, JSON.stringify(await change(path)));
}

/** Отвечает на запросы страницы к адресам `/api/…`. */
export async function answerApi(
  discovery: FactoryDiscovery,
  request: IncomingMessage,
  response: ServerResponse,
): Promise<void> {
  const { pathname, searchParams } = new URL(request.url ?? "/", "http://127.0.0.1");
  switch (`${request.method} ${pathname}`) {
    case "GET /api/health":
      return sendJson(response, healthAnswer);
    case "GET /api/events":
      return streamEvents(discovery, response);
    case "GET /api/folders": {
      const view = await discovery.openFolder(searchParams.get("path") ?? undefined);
      return sendJson(response, JSON.stringify(view));
    }
    case "POST /api/search-places":
      return changePlaces(discovery.addPlace, request, response);
    case "DELETE /api/search-places":
      return changePlaces(discovery.removePlace, request, response);
    default:
      response.writeHead(404).end();
  }
}
