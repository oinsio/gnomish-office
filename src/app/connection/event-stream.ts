import type { ServerResponse } from "node:http";
import type { Discovery } from "../../observation/discovery.ts";

const signOfLifePeriod = 2000;

/** Держит подключение страницы: присылает список при каждом изменении и знак, что приложение живо. */
export function streamEvents(discovery: Discovery, response: ServerResponse): void {
  const send = (event: "list" | "alive", data: unknown) => {
    response.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
  };
  response.writeHead(200, { "content-type": "text/event-stream", "cache-control": "no-store" });
  send("alive", {});
  const signsOfLife = setInterval(send, signOfLifePeriod, "alive", {});
  const unsubscribe = discovery.subscribe((list) => send("list", list));
  response.on("close", () => {
    clearInterval(signsOfLife);
    unsubscribe();
  });
}
