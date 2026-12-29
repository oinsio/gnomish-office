import {
  type AwaitingTasks,
  type Factory,
  type FactoryDetails,
  isSameFactory,
  unknown,
} from "../../observation/contract.ts";
import { Temporal } from "../../shared/clock.ts";
import { describeSituation, type WorkshopSituation } from "../../workshop/workshop-situation.ts";
import type { KnownPipeline } from "./workshop-obstacle.ts";

/** Последние сведения о задачах от приложения. */
export type TaskNews = {
  /** Сведений нет, пока приложение не прочитало файлы фабрик. */
  details: FactoryDetails | undefined;
  awaiting: AwaitingTasks | undefined;
};

/** Последний список ждущих задач фабрики и когда он получен. Его нет, пока приложение его не узнало. */
export function findAwaitingList(awaiting: AwaitingTasks | undefined, factory: Factory) {
  const knowledge = awaiting?.find((about) => isSameFactory(about.factory, factory))?.knowledge;
  return knowledge && "list" in knowledge ? knowledge : undefined;
}

/** Обстановка в цехе этой фабрики по последним сведениям. */
export function findSituation(
  { details, awaiting }: TaskNews,
  factory: Factory,
  { pipeline, workLimit }: KnownPipeline,
): WorkshopSituation | null {
  const known = details?.factories.find((about) => isSameFactory(about.factory, factory));
  if (!details || !known) return null;
  const { report, tasksInProgress, slotCount, handedTasks } = known;
  const received = findAwaitingList(awaiting, factory);
  return describeSituation({
    factoryStatus: report.status === unknown ? null : report.status,
    pipeline,
    workLimit,
    tasksInProgress,
    slotCount,
    handedTasks: handedTasks.map((task) => ({
      ...task,
      handedAt: Temporal.Instant.from(task.handedAt),
    })),
    awaitingTasks: received?.list.tasks ?? null,
    awaitingKnownAt: Temporal.Instant.from(received?.receivedAt ?? details.observedSince),
  });
}
