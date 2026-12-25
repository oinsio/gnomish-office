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

/** Рассылает сведения и помнит последние. То же самое второй раз не отправляет. */
function createBroadcast<Message>(send: (message: Message) => void) {
  let last: Message | undefined;
  return {
    publish(message: Message) {
      if (JSON.stringify(message) === JSON.stringify(last)) return;
      last = message;
      send(message);
    },
    last: () => last,
    forget: () => {
      last = undefined;
    },
  };
}

export type Page = { listener: PageListener; openFactory: Factory | undefined };

/** Открытые страницы. Новая страница сразу получает последние сведения. */
export function createPages() {
  const pages = new Set<Page>();
  const toEach = (act: (listener: PageListener) => void) => {
    for (const { listener } of pages) act(listener);
  };
  const details = createBroadcast<FactoryDetails>((message) =>
    toEach(({ acceptDetails }) => acceptDetails(message)),
  );
  const awaiting = createBroadcast<AwaitingTasks>((message) =>
    toEach(({ acceptAwaiting }) => acceptAwaiting(message)),
  );
  const pipelines = createBroadcast<Pipelines>((message) =>
    toEach(({ acceptPipelines }) => acceptPipelines(message)),
  );

  return {
    details,
    awaiting,
    pipelines,
    hasNone: () => pages.size === 0,
    add(page: Page) {
      const lastDetails = details.last();
      const lastAwaiting = awaiting.last();
      if (lastDetails) page.listener.acceptDetails(lastDetails);
      if (lastAwaiting) page.listener.acceptAwaiting(lastAwaiting);
      const lastPipelines = pipelines.last();
      if (lastPipelines) page.listener.acceptPipelines(lastPipelines);
      pages.add(page);
    },
    remove(page: Page) {
      pages.delete(page);
      if (pages.size > 0) return;
      details.forget();
      awaiting.forget();
      pipelines.forget();
    },
    isOpenSomewhere: (factory: Factory) =>
      [...pages].some(({ openFactory }) => openFactory && isSameFactory(openFactory, factory)),
  };
}
