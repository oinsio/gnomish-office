import type { ServerResponse } from "node:http";
import type { FactoryDiscovery } from "../../observation/discovery.ts";
import type { ValueOf } from "../../shared/named-values.ts";
import { CacheControl, ContentType, HttpHeader, HttpStatus } from "../http.ts";
import { StreamEvent } from "../office-address.ts";

const signOfLifePeriodMs = 2000;

// Requirement: app/connection / Скорость открытия
/** Держит подключение страницы: присылает список при каждом изменении и знак, что приложение живо. */
export function streamEvents(discovery: FactoryDiscovery, response: ServerResponse): void {
  const send = (event: ValueOf<typeof StreamEvent>, data: unknown) => {
    response.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
  };
  response.writeHead(HttpStatus.ok, {
    [HttpHeader.contentType]: ContentType.eventStream,
    [HttpHeader.cacheControl]: CacheControl.never,
  });
  send(StreamEvent.alive, {});
  const signsOfLife = setInterval(send, signOfLifePeriodMs, StreamEvent.alive, {});
  const unsubscribe = discovery.subscribe((list) => send(StreamEvent.list, list));
  response.on("close", () => {
    clearInterval(signsOfLife);
    unsubscribe();
  });
}
