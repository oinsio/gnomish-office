import type { AwaitingTasks, FactoryDetails, FactoryList } from "../../src/observation/contract.ts";
import type { TaskDocuments } from "../../src/observation/documents-contract.ts";
import type { Pipelines } from "../../src/observation/pipeline-contract.ts";
import type { TaskLaws } from "../../src/observation/task-law-contract.ts";

const betweenMessages = "\n\n";

type LastMessages = {
  list?: FactoryList;
  details?: FactoryDetails;
  awaiting?: AwaitingTasks;
  pipelines?: Pipelines;
  documents?: TaskDocuments;
  taskLaws?: TaskLaws;
  connected?: { connection: string };
};

/** Сообщение потока: `event: list\ndata: {"factories":[]}`. */
const messageForm = /^event: (?<kind>\w+)\ndata: (?<data>.*)$/;

function parseMessage(event: string): LastMessages {
  const { kind = "", data = "{}" } = messageForm.exec(event)?.groups ?? {};
  return { [kind]: JSON.parse(data) };
}

/** Читает поток сведений так же, как страница, и помнит последние полученные сообщения. */
export async function readEvents(address: string) {
  const stop = new AbortController();
  const response = await fetch(`${address}/api/events`, { signal: stop.signal });
  let last: LastMessages = {};

  async function read() {
    let rest = "";
    for await (const chunk of response.body?.pipeThrough(new TextDecoderStream()) ?? []) {
      const events = (rest + chunk).split(betweenMessages);
      rest = events.pop() ?? "";
      for (const event of events) last = { ...last, ...parseMessage(event) };
    }
  }

  // Конец чтения при остановке ожидаем, поэтому ошибка здесь ничего не значит.
  void read().catch(() => undefined);
  return {
    last: () => last.list,
    details: () => last.details,
    awaiting: () => last.awaiting,
    pipelines: () => last.pipelines,
    documents: () => last.documents,
    taskLaws: () => last.taskLaws,
    connection: () => last.connected?.connection,
    projects: () => last.list?.factories.map(({ project }) => project),
    homes: () => last.list?.searchPlaces.map(({ home }) => home),
    stop: () => stop.abort(),
  };
}
