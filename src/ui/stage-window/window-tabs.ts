import { useEffect, useRef, useState } from "react";
import { type Factory, Knowledge } from "../../observation/contract.ts";
import type { SharedInstructions } from "../../observation/law-contract.ts";
import type { ValueOf } from "../../shared/named-values.ts";
import type { NoAnswer, OfficeRequests } from "../office-requests.ts";
import { useSteady } from "../workshop/steady-value.ts";

/** Вкладки окна этапа по порядку. */
export const StageTab = { stage: "stage", shared: "shared" } as const;
export type StageTab = ValueOf<typeof StageTab>;

/** Что приложение ответило об общих инструкциях коммита. Ответа нет, пока они читаются. */
export type SharedAnswer = SharedInstructions | NoAnswer | undefined;

/** Коммит не меняется, поэтому прочитанное второй раз просить незачем. А отказ мог быть случайным. */
const isRead = (answer: SharedAnswer) =>
  answer !== undefined && "state" in answer && answer.state === Knowledge.known;

/** Соседняя вкладка. За последней идёт первая, и наоборот. */
export function nextTab(tab: StageTab, step: 1 | -1): StageTab {
  const tabs = Object.values(StageTab);
  return tabs.at((tabs.indexOf(tab) + step) % tabs.length) ?? tab;
}

// Requirement: ui/stage-window / Вкладки окна этапа
// Requirement: ui/stage-window / Окно помнит вкладку
/**
 * Выбранная вкладка окна и общие инструкции показанного коммита. Приложение читает их, только
 * когда вкладка «Общие инструкции» открыта, и окно помнит ответ, пока оно открыто.
 */
export function useWindowTabs(
  factory: Factory,
  commit: string,
  read: OfficeRequests["readSharedInstructions"],
) {
  const [chosen, setChosen] = useState<StageTab>(StageTab.stage);
  const [answers, setAnswers] = useState<ReadonlyMap<string, SharedAnswer>>(new Map());
  /** Коммиты, об общих инструкциях которых спрашивать больше не нужно: они читаются или прочитаны. */
  const asked = useRef(new Set<string>());
  const steadyFactory = useSteady(factory);
  const isShared = chosen === StageTab.shared;

  useEffect(() => {
    if (!isShared || asked.current.has(commit)) return;
    asked.current.add(commit);
    const remember = (answer: SharedAnswer) =>
      setAnswers((before) => new Map(before).set(commit, answer));
    remember(undefined);
    void read({ factory: steadyFactory, commit }).then((answer) => {
      if (!isRead(answer)) asked.current.delete(commit);
      remember(answer);
    });
  }, [isShared, commit, steadyFactory, read]);

  return { chosen, choose: setChosen, shared: answers.get(commit) };
}
