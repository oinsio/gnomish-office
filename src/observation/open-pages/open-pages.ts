import {
  type AwaitingTasks,
  type Factory,
  type FactoryDetails,
  type FactoryList,
  factoryKey,
  isSameFactory,
} from "../contract.ts";
import type { OpenTask, TaskDocuments } from "../documents-contract.ts";
import type { OpenStage, StageLaws } from "../law-contract.ts";
import type { Pipelines } from "../pipeline-contract.ts";
import type { TaskLaws } from "../task-law-contract.ts";

/** Что получает открытая страница. Каждое сообщение несёт сведения целиком. */
export type PageListener = {
  acceptList: (list: FactoryList) => void;
  acceptDetails: (details: FactoryDetails) => void;
  acceptAwaiting: (tasks: AwaitingTasks) => void;
  acceptPipelines: (pipelines: Pipelines) => void;
  acceptDocuments: (documents: TaskDocuments) => void;
  acceptLaws: (laws: StageLaws) => void;
  acceptTaskLaws: (laws: TaskLaws) => void;
};

export type Page = {
  listener: PageListener;
  openFactory: Factory | undefined;
  /** Задача, карточка которой открыта на странице. */
  openTask: OpenTask | undefined;
  /** Этап, окно которого открыто на странице. */
  openStage: OpenStage | undefined;
  /** Фабрика, окно этапа которой показывает на странице переключатель закона. */
  openLawSwitch: Factory | undefined;
};

const openTaskKey = ({ factory, taskId }: OpenTask) =>
  JSON.stringify([factoryKey(factory), taskId]);

const openStageKey = ({ factory, stage, commit, files }: OpenStage) =>
  JSON.stringify([factoryKey(factory), stage, commit, files]);

/** Из одинаковых, то есть с одним ключом, остаётся одно. */
const withoutRepeats = <Opened>(all: readonly Opened[], keyOf: (opened: Opened) => string) => [
  ...new Map(all.map((opened) => [keyOf(opened), opened])).values(),
];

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

/** Рассылки сведений каждого вида. */
function createBroadcasts(pages: ReadonlySet<Page>) {
  const details = createBroadcast<FactoryDetails>(pages, (listener, message) =>
    listener.acceptDetails(message),
  );
  const awaiting = createBroadcast<AwaitingTasks>(pages, (listener, message) =>
    listener.acceptAwaiting(message),
  );
  const pipelines = createBroadcast<Pipelines>(pages, (listener, message) =>
    listener.acceptPipelines(message),
  );
  const documents = createBroadcast<TaskDocuments>(pages, (listener, message) =>
    listener.acceptDocuments(message),
  );
  const laws = createBroadcast<StageLaws>(pages, (listener, message) =>
    listener.acceptLaws(message),
  );
  const taskLaws = createBroadcast<TaskLaws>(pages, (listener, message) =>
    listener.acceptTaskLaws(message),
  );
  return { details, awaiting, pipelines, documents, laws, taskLaws };
}

/** Открытые страницы. Новая страница сразу получает последние сведения. */
export function createPages() {
  const pages = new Set<Page>();
  const sent = createBroadcasts(pages);
  const broadcasts = Object.values(sent);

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

  /** Задачи, карточки которых открыты хотя бы на одной странице. */
  const openTasks = () =>
    withoutRepeats(
      [...pages].flatMap(({ openTask }) => openTask ?? []),
      openTaskKey,
    );

  /** Этапы, окна которых открыты хотя бы на одной странице. */
  const openStages = () =>
    withoutRepeats(
      [...pages].flatMap(({ openStage }) => openStage ?? []),
      openStageKey,
    );

  /** Фабрики, переключатель закона которых открыт хотя бы на одной странице. */
  const openLawSwitches = () =>
    withoutRepeats(
      [...pages].flatMap(({ openLawSwitch }) => openLawSwitch ?? []),
      factoryKey,
    );

  const hasNone = () => pages.size === 0;

  return {
    ...sent,
    add,
    remove,
    isOpenSomewhere,
    openTasks,
    openStages,
    openLawSwitches,
    hasNone,
  };
}
