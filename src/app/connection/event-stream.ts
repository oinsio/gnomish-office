import type { ServerResponse } from "node:http";
import type { FactoryList } from "../../observation/contract.ts";
import type { FactoryDiscovery } from "../../observation/discovery.ts";
import type { ValueOf } from "../../shared/named-values.ts";
import { CacheControl, ContentType, HttpHeader, HttpStatus } from "../http.ts";
import { StreamEvent } from "../office-address.ts";

const signOfLifePeriodMs = 2000;

const messageLine = (field: "event" | "data", value: string) => `${field}: ${value}\n`;
const endOfMessage = "\n";

/** Сообщение в формате Server-Sent Events. Браузер считает его законченным, когда видит пустую строку. */
const eventMessage = (event: ValueOf<typeof StreamEvent>, data: unknown) =>
  messageLine("event", event) + messageLine("data", JSON.stringify(data)) + endOfMessage;

// Requirement: app/connection / Скорость открытия
/** Держит подключение страницы: присылает список при каждом изменении и знак, что приложение живо. */
export function streamEvents(discovery: FactoryDiscovery, response: ServerResponse): void {
  const sendList = (list: FactoryList) => response.write(eventMessage(StreamEvent.list, list));
  const sendSignOfLife = () => response.write(eventMessage(StreamEvent.alive, {}));

  response.writeHead(HttpStatus.ok, {
    [HttpHeader.contentType]: ContentType.eventStream,
    [HttpHeader.cacheControl]: CacheControl.never,
  });
  sendSignOfLife();
  const signsOfLife = setInterval(sendSignOfLife, signOfLifePeriodMs);
  const unsubscribe = discovery.subscribe(sendList);
  response.on("close", () => {
    clearInterval(signsOfLife);
    unsubscribe();
  });
}
