import { useState } from "react";
import type { LawSwitch } from "./law-switch.ts";

/** Окну незачем менять выбранную строку самому. */
export const keepChoice = Symbol("keepChoice");

// Requirement: ui/stage-window / Выбор строки переключателя
// Requirement: ui/stage-window / Окно этапа из карточки задачи
/**
 * Выбранная строка переключателя: коммит её закона или ничего, если выбрана строка для новых
 * задач. Окно из карточки один раз выбирает строку само, когда закон её задачи стал известен.
 */
export function useChosenRow(isFromCard: boolean) {
  const [chosen, setChosen] = useState<string>();
  const [isAimed, setAimed] = useState(!isFromCard);

  function choose(next: string | undefined) {
    setChosen(next);
    setAimed(true);
  }

  /** Строка, которую окно выбирает само: закон задачи из карточки или возврат к новым задачам. */
  function findOwnChoice(lawSwitch: LawSwitch | undefined, forNewTasks: string) {
    const aim = lawSwitch?.cardTaskCommit;
    if (!isAimed && aim !== undefined) return aim === forNewTasks ? undefined : aim;
    // Задачи выбранной строки ушли из работы, поэтому окно возвращается к закону для новых задач.
    const hasChosenRow = lawSwitch?.others.some((row) => row.commit === chosen) ?? false;
    return chosen !== undefined && !hasChosenRow ? undefined : keepChoice;
  }

  return { chosen, choose, findOwnChoice };
}
