import { useState } from "react";
import { type HallThing, ThingKind } from "../../scene/thing-choice.ts";

/** Задача, из карточки которой открыто окно этапа. */
export type CardTask = { taskId: string; taskNumber: string };

/** Какое окно открыто поверх зала. Оно одно, поэтому двух окон сразу не бывает. */
export type OpenedWindow = {
  /** Предмет зала, окно которого открыто: куб открывает карточку, а подпись участка окно этапа. */
  opened: HallThing | undefined;
  /** Окно этапа открыто из карточки этой задачи и после закрытия вернёт её. */
  fromCard: CardTask | undefined;
  /** Карточка открыта снова после окна этапа. Выбор с клавиатуры ждёт кнопка, которая его открыла. */
  isBackInCard: boolean;
};

export const nothingOpened: OpenedWindow = {
  opened: undefined,
  fromCard: undefined,
  isBackInCard: false,
};

/** Человек выбрал предмет в зале или в описании цеха. */
export const openThing = (thing: HallThing): OpenedWindow => ({ ...nothingOpened, opened: thing });

// Requirement: ui/task-card / Кнопка «Закон этапа»
/** Карточка закрывается, а вместо неё открывается окно этапа её задачи. */
export const openStageFromCard = (stage: string, task: CardTask): OpenedWindow => ({
  opened: { kind: ThingKind.stationLabel, name: stage },
  fromCard: task,
  isBackInCard: false,
});

// Requirement: ui/stage-window / Возврат из окна этапа в карточку
/** Закрытие окна этапа, открытого из карточки, возвращает карточку. Остальное просто закрывается. */
export const closeWindow = ({ fromCard }: OpenedWindow): OpenedWindow =>
  fromCard
    ? {
        opened: { kind: ThingKind.cube, name: fromCard.taskNumber },
        fromCard: undefined,
        isBackInCard: true,
      }
    : nothingOpened;

// Requirement: ui/task-card / Окно карточки
// Requirement: ui/stage-window / Окно этапа
export function useOpenedWindow() {
  const [window, setWindow] = useState(nothingOpened);
  return {
    ...window,
    open: (thing: HallThing) => setWindow(openThing(thing)),
    openStageFromCard: (stage: string, task: CardTask) => setWindow(openStageFromCard(stage, task)),
    close: () => setWindow(closeWindow),
  };
}
