import {
  type Factory,
  HiddenKind,
  type HiddenRecord,
  hiddenRecordKey,
  hidesFactory,
  isSameFactory,
  type NeverStartedProject,
} from "../contract.ts";
import { HidingRefusal } from "../hiding-contract.ts";

/** Всё, что человек скрыл. */
export type HiddenFactories = readonly HiddenRecord[];

/** Фабрики и незапускавшиеся проекты, прочитанные с диска. */
export type Found = {
  factories: readonly Factory[];
  neverStartedProjects: readonly NeverStartedProject[];
};

const isSameProject = (first: NeverStartedProject, second: NeverStartedProject) =>
  first.home === second.home && first.project === second.project;

const isSameRecord = (first: HiddenRecord, second: HiddenRecord) =>
  hiddenRecordKey(first) === hiddenRecordKey(second);

const isProjectHidden = (hidden: HiddenFactories, project: NeverStartedProject) =>
  hidden.some((record) => record.kind === HiddenKind.project && isSameProject(record, project));

/** Что остаётся найденным, когда скрытое убрано. */
export function withoutHidden({ factories, neverStartedProjects }: Found, hidden: HiddenFactories) {
  return {
    factories: factories.filter(
      (factory) => !hidden.some((record) => hidesFactory(record, factory)),
    ),
    neverStartedProjects: neverStartedProjects.filter(
      (project) => !isProjectHidden(hidden, project),
    ),
  };
}

/** Почему это нельзя скрыть. Если можно, возвращает `undefined`. */
function findRefusal(record: HiddenRecord, found: Found): HidingRefusal | undefined {
  switch (record.kind) {
    case HiddenKind.factory: {
      const isFound = found.factories.some((factory) => isSameFactory(factory, record));
      return isFound ? undefined : HidingRefusal.notFound;
    }
    case HiddenKind.project: {
      if (found.factories.some((factory) => isSameProject(factory, record))) {
        return HidingRefusal.hasFactory;
      }
      const isFound = found.neverStartedProjects.some((project) => isSameProject(project, record));
      return isFound ? undefined : HidingRefusal.notFound;
    }
  }
}

// Requirement: observation/hidden-factories / Скрытие фабрики
// Requirement: observation/hidden-factories / Скрытие незапускавшегося проекта
// Requirement: observation/hidden-factories / Повтор и отказ в скрытии
/** Скрывает найденное. Скрыть то же самое второй раз можно, и это ничего не меняет. */
export function hide(
  hidden: HiddenFactories,
  record: HiddenRecord,
  found: Found,
): HiddenFactories | HidingRefusal {
  if (hidden.some((known) => isSameRecord(known, record))) return hidden;
  return findRefusal(record, found) ?? [...hidden, record];
}

// Requirement: observation/hidden-factories / Возврат скрытого
/** Убирает ровно эту запись. Фабрика, скрытая отдельно от своего проекта, остаётся скрытой. */
export const reveal = (hidden: HiddenFactories, record: HiddenRecord): HiddenFactories =>
  hidden.filter((known) => !isSameRecord(known, record));
