import { useState } from "react";
import { type Factory, isSameFactory } from "../../observation/contract.ts";

/** Этап в списке этапов фабрики на странице настроек. */
export type ListedStagePlace = { factory: Factory; stage: string };

type StageWindowPlace = {
  opened: ListedStagePlace | undefined;
  /** Этап, окно которого закрыли последним. Когда открывают новое окно, о нём забывают. */
  closed: ListedStagePlace | undefined;
};

// Requirement: ui/factory-pipeline / Этап в списке открывает окно этапа
/** Этап, окно которого открыто со страницы настроек. Он один на всю страницу. */
export function useOpenedStage() {
  const [{ opened, closed }, setPlace] = useState<StageWindowPlace>({
    opened: undefined,
    closed: undefined,
  });
  return {
    opened,
    open: (place: ListedStagePlace) => setPlace({ opened: place, closed: undefined }),
    close: () => setPlace((before) => ({ opened: undefined, closed: before.opened })),
    /** Этап этой фабрики, окно которого только что закрыли. */
    closedStageOf: (factory: Factory) =>
      closed && isSameFactory(closed.factory, factory) ? closed.stage : undefined,
  };
}
