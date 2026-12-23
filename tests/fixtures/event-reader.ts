import type { FactoryList } from "../../src/observation/contract.ts";

/** Читает поток сведений так же, как страница, и помнит последний полученный список. */
export async function readEvents(address: string) {
  const stop = new AbortController();
  const response = await fetch(`${address}/api/events`, { signal: stop.signal });
  let last: FactoryList | undefined;

  async function read() {
    let rest = "";
    for await (const chunk of response.body?.pipeThrough(new TextDecoderStream()) ?? []) {
      const events = (rest + chunk).split("\n\n");
      rest = events.pop() ?? "";
      const lists = events.filter((event) => event.startsWith("event: list\ndata: "));
      const newest = lists.at(-1);
      if (newest) last = JSON.parse(newest.slice("event: list\ndata: ".length));
    }
  }

  // Конец чтения при остановке ожидаем, поэтому ошибка здесь ничего не значит.
  void read().catch(() => undefined);
  return {
    last: () => last,
    projects: () => last?.factories.map(({ project }) => project),
    homes: () => last?.searchPlaces.map(({ home }) => home),
    stop: () => stop.abort(),
  };
}
