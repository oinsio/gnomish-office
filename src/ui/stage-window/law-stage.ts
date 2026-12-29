import { useEffect, useState } from "react";
import { Knowledge } from "../../observation/contract.ts";
import type { LawStage, LawStageWish } from "../../observation/law-contract.ts";
import type { NoAnswer, OfficeRequests } from "../office-requests.ts";
import { useSteady } from "../workshop/steady-value.ts";

/** Что приложение ответило об этапе из коммита задачи. Ответа нет, пока этап читается. */
export type LawStageAnswer = LawStage | NoAnswer | undefined;

/** Что приложение узнало об этапе. Этого нет, пока ответа нет и когда прочитать этап не удалось. */
export const findKnownStage = (answer: LawStageAnswer) =>
  answer && "state" in answer && answer.state === Knowledge.known ? answer : undefined;

// Requirement: ui/stage-window / Выбор строки переключателя
/** Этап из коммита выбранной строки. Пока строка та же, приложение читает его один раз. */
export function useLawStage(
  wish: LawStageWish | undefined,
  readLawStage: OfficeRequests["readLawStage"],
): LawStageAnswer {
  const asked = useSteady(wish);
  const [read, setRead] = useState<{ asked: LawStageWish; answer: LawStage | NoAnswer }>();
  useEffect(() => {
    if (!asked) return undefined;
    let isWanted = true;
    void readLawStage(asked).then((answer) => {
      if (isWanted) setRead({ asked, answer });
    });
    return () => {
      isWanted = false;
    };
  }, [asked, readLawStage]);
  return read && read.asked === asked ? read.answer : undefined;
}
