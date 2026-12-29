import type { ServerResponse } from "node:http";
import type { Observation } from "../../observation/observation.ts";
import type { ValueOf } from "../../shared/named-values.ts";
import { CacheControl, ContentType, HttpHeader, HttpStatus } from "../http.ts";
import { StreamEvent } from "../office-address.ts";
import type { PageConnections } from "./page-connections.ts";

const signOfLifePeriodMs = 2000;

const messageLine = (field: "event" | "data", value: string) => `${field}: ${value}\n`;
const endOfMessage = "\n";

/** Сообщение в формате Server-Sent Events. Браузер считает его законченным, когда видит пустую строку. */
const eventMessage = (event: ValueOf<typeof StreamEvent>, data: unknown) =>
  messageLine("event", event) + messageLine("data", JSON.stringify(data)) + endOfMessage;

// Requirement: app/connection / Скорость открытия
/** Держит подключение страницы: присылает сведения при каждом изменении и знак, что приложение живо. */
export function streamEvents(
  observation: Observation,
  connections: PageConnections,
  response: ServerResponse,
): void {
  const send = (event: ValueOf<typeof StreamEvent>) => (data: unknown) =>
    response.write(eventMessage(event, data));
  const sendSignOfLife = () => send(StreamEvent.alive)({});

  response.writeHead(HttpStatus.ok, {
    [HttpHeader.contentType]: ContentType.eventStream,
    [HttpHeader.cacheControl]: CacheControl.never,
  });
  sendSignOfLife();
  const signsOfLife = setInterval(sendSignOfLife, signOfLifePeriodMs);
  const page = observation.openPage({
    acceptList: send(StreamEvent.list),
    acceptDetails: send(StreamEvent.details),
    acceptAwaiting: send(StreamEvent.awaiting),
    acceptPipelines: send(StreamEvent.pipelines),
    acceptDocuments: send(StreamEvent.documents),
    acceptLaws: send(StreamEvent.laws),
    acceptTaskLaws: send(StreamEvent.taskLaws),
  });
  const connection = connections.add(page);
  send(StreamEvent.connected)({ connection });
  response.on("close", () => {
    clearInterval(signsOfLife);
    connections.remove(connection);
    page.close();
  });
}
