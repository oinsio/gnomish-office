import {
  type AwaitingTasks,
  type Factory,
  type FactoryDetails,
  type FactoryList,
  isSameFactory,
} from "../contract.ts";
import type { Pipelines } from "../pipeline-contract.ts";

/** Что получает открытая страница. Каждое сообщение несёт сведения целиком. */
export type PageListener = {
  acceptList: (list: FactoryList) => void;
  acceptDetails: (details: FactoryDetails) => void;
  acceptAwaiting: (tasks: AwaitingTasks) => void;
  acceptPipelines: (pipelines: Pipelines) => void;
};

export type Page = { listener: PageListener; openFactory: Factory | undefined };

/** Рассылает страницам сведения одного вида и помнит последние. */
function createBroadcast<Message>(
  pages: ReadonlySet<Page>,
  send: (listener: PageListener, message: Message) => void,
) {
  let last: Message | undefined;

  /** То же самое второй раз не отправляет. */
  function publish(message: Message) {
    if (JSON.stringify(message) === JSON.stringify(last)) return;
    last = message;
    for (const { listener } of pages) send(listener, message);
  }

  function sendLastTo({ listener }: Page) {
    if (last) send(listener, last);
  }

  function forget() {
    last = undefined;
  }

  return { publish, sendLastTo, forget };
}

/** Открытые страницы. Новая страница сразу получает последние сведения. */
export function createPages() {
  const pages = new Set<Page>();
  const details = createBroadcast<FactoryDetails>(pages, (listener, message) =>
    listener.acceptDetails(message),
  );
  const awaiting = createBroadcast<AwaitingTasks>(pages, (listener, message) =>
    listener.acceptAwaiting(message),
  );
  const pipelines = createBroadcast<Pipelines>(pages, (listener, message) =>
    listener.acceptPipelines(message),
  );
  const broadcasts = [details, awaiting, pipelines];

  /** Отдаёт новой странице последние сведения. Дальше она получает их вместе с остальными. */
  function add(page: Page) {
    for (const broadcast of broadcasts) broadcast.sendLastTo(page);
    pages.add(page);
  }

  /** После последней страницы забывает сведения, потому что к приходу новой они устареют. */
  function remove(page: Page) {
    pages.delete(page);
    if (pages.size > 0) return;
    for (const broadcast of broadcasts) broadcast.forget();
  }

  const isOpenSomewhere = (factory: Factory) =>
    [...pages].some(({ openFactory }) => openFactory && isSameFactory(openFactory, factory));

  const hasNone = () => pages.size === 0;

  return { details, awaiting, pipelines, add, remove, isOpenSomewhere, hasNone };
}
