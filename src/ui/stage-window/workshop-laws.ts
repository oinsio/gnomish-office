import { useEffect } from "react";
import type { Factory } from "../../observation/contract.ts";
import { isSameFactory } from "../../observation/contract.ts";
import type { TaskLaws } from "../../observation/task-law-contract.ts";
import { Ownership } from "../../workshop/workshop-situation.ts";
import type { CardTask } from "../hall-window/opened-window.ts";
import type { OfficeRequests } from "../office-requests.ts";
import { findSituation, type TaskNews } from "../workshop/shown-situation.ts";
import { useSteady } from "../workshop/steady-value.ts";
import type { KnownPipeline } from "../workshop/workshop-obstacle.ts";
import { describeLawSwitch, type LawSwitch } from "./law-switch.ts";

/** Что цех знает о задачах фабрики и об их законах. */
export type WorkshopTasks = TaskNews & { taskLaws: TaskLaws | undefined };

type LawSwitchSettings = {
  factory: Factory;
  /** Последний известный конвейер фабрики. По нему цех расставляет задачи. */
  known: KnownPipeline;
  /** Коммит, который окно показывает как закон для новых задач. */
  forNewTasks: { commit: string; committedAt: string };
  /** Задач нет, когда окно открыто не из цеха. Тогда и переключателя нет. */
  workshop: WorkshopTasks | undefined;
  /** Задача, из карточки которой открыто окно. */
  fromCard: CardTask | undefined;
  showLawSwitch: OfficeRequests["showLawSwitch"];
};

// Requirement: ui/stage-window / Переключатель следит за цехом
/** Строки переключателя закона. Пока окно цеха открыто, приложение узнаёт законы задач фабрики. */
export function useLawSwitch(settings: LawSwitchSettings): LawSwitch | undefined {
  const { known, forNewTasks, workshop, fromCard, showLawSwitch } = settings;
  const factory = useSteady(settings.factory);
  const open = useSteady({ factory, taskId: fromCard?.taskId ?? null });
  const isInWorkshop = workshop !== undefined;
  useEffect(() => {
    if (!isInWorkshop) return undefined;
    showLawSwitch(open);
    return () => showLawSwitch(undefined);
  }, [isInWorkshop, open, showLawSwitch]);

  if (!workshop) return undefined;
  const situation = findSituation(workshop, factory, known);
  return describeLawSwitch({
    inProgress: [...(situation?.tasksAtStations ?? []), ...(situation?.offPipelineTasks ?? [])],
    waiting: situation?.awaitingTasks.filter(({ ownership }) => ownership === Ownership.own) ?? [],
    laws: workshop.taskLaws?.find((about) => isSameFactory(about.factory, factory)),
    forNewTasks,
    fromCard,
  });
}
