import type { TFunction } from "i18next";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import {
  type IntervalAnswer,
  IntervalOutcome,
  type Pipelines,
} from "../../observation/pipeline-contract.ts";
import { type NoAnswer, noAnswer, type OfficeRequests } from "../office-requests.ts";

type CheckIntervalSettings = {
  /** Промежутка нет, пока приложение не прочитало свои настройки. */
  pipelines: Pipelines | undefined;
  isConnected: boolean;
  requests: Pick<OfficeRequests, "setCheckInterval">;
};

export type CheckIntervalModel = {
  /** Слова вокруг поля: «Проверять этапы каждые» и «секунд». */
  caption: { before: string; after: string };
  text: string;
  type: (text: string) => void;
  submitText: string;
  /** Сохранения нет, пока менять промежуток нельзя. */
  submit: (() => void) | undefined;
  brokenFileText: string | undefined;
  hintText: string | undefined;
  refusalText: string | undefined;
};

const onlyDigits = /^\d+$/;

/** Число уходит числом, а остальное как набрано. Годится ли оно, решает приложение. */
const readSeconds = (typed: string) => (onlyDigits.test(typed) ? Number(typed) : typed);

/** Почему промежуток не сохранился. Если сохранился, текста нет. */
function describeRefusal(answer: IntervalAnswer | NoAnswer, t: TFunction): string | undefined {
  switch (answer.outcome) {
    case IntervalOutcome.accepted:
      return undefined;
    case IntervalOutcome.refused:
      return t("pipeline.interval.refusal.wrong");
    case IntervalOutcome.notSaved:
      return t("pipeline.interval.refusal.notSaved", { file: answer.file });
    case IntervalOutcome.fileBroken:
      return t("pipeline.interval.fileBroken", { file: answer.file });
    case noAnswer:
      return t("pipeline.interval.refusal.noAnswer");
  }
}

// Requirement: ui/factory-pipeline / Промежуток сверки в настройках
// Requirement: ui/factory-pipeline / Отказ при сохранении промежутка сверки
/** Поле, в котором человек задаёт, как часто сверять конвейеры фабрик. */
export function useCheckInterval(settings: CheckIntervalSettings): CheckIntervalModel | undefined {
  const { pipelines, isConnected, requests } = settings;
  const { t } = useTranslation();
  /** Набранный, но ещё не сохранённый промежуток. Новые сведения его не стирают. */
  const [draft, setDraft] = useState<string>();
  const [lastAnswer, setLastAnswer] = useState<IntervalAnswer | NoAnswer>();
  if (!pipelines) return undefined;

  const { checkIntervalSeconds, brokenSettingsFile: file } = pipelines;
  const text = draft ?? String(checkIntervalSeconds);
  const changeText = (typed: string) => {
    setDraft(typed);
    setLastAnswer(undefined);
  };
  const save = async () => {
    const answer = await requests.setCheckInterval(readSeconds(text));
    setLastAnswer(answer);
    if (answer.outcome !== IntervalOutcome.accepted) return;
    // Пока приложение отвечало, человек мог начать вводить другое число. Его не стираем.
    setDraft((current) => (current === text ? undefined : current));
  };
  return {
    caption: { before: t("pipeline.interval.before"), after: t("pipeline.interval.after") },
    text,
    type: changeText,
    submitText: t("pipeline.interval.save"),
    submit: isConnected && !file ? () => void save() : undefined,
    brokenFileText: file ? t("pipeline.interval.fileBroken", { file }) : undefined,
    hintText: isConnected ? undefined : t("connection.neededForInterval"),
    refusalText: lastAnswer && describeRefusal(lastAnswer, t),
  };
}
