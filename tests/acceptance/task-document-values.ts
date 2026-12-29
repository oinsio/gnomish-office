import { defineParameterType } from "playwright-bdd";
import { textsIn } from "./quoted-texts.ts";

// Слова сценариев о том, что фабрика записала в документы задачи.

/** Попытка в документе состояния. `null`, если сценарий не назвал время её начала. */
export type NamedAttempt = {
  stage: string;
  round: number;
  result: string;
  startedAt: string | null;
};

/** На этапе `implement` попытку `0` с итогом `passed`, начатую в `2026-12-26T07:35:37Z`. */
defineParameterType({
  name: "attempt",
  regexp:
    /(?:на этапе `[^`]*` попытку `[^`]*`|попытку `[^`]*` на этапе `[^`]*`) с итогом `[^`]*`(?:, начатую в `[^`]*`)?/,
  transformer: (text: string): NamedAttempt => {
    const valueAfter = (word: string) => new RegExp(`${word} \`([^\`]*)\``).exec(text)?.[1];
    return {
      stage: valueAfter("этапе") ?? "",
      round: Number(valueAfter("попытку")),
      result: valueAfter("итогом") ?? "",
      startedAt: valueAfter("начатую в") ?? null,
    };
  },
});

export type NamedDecision = { text: string; author: string; stage: string };

/** Решение: «Удалять сразу» автора `anna` на этапе `implement`. */
defineParameterType({
  name: "decision",
  regexp: /«([^»]*)» автора `([^`]*)` на этапе `([^`]*)`/,
  transformer: (text: string, author: string, stage: string): NamedDecision => ({
    text,
    author,
    stage,
  }),
});

export type NamedOutcome = { written: string; field: string; value: string };

/** Итог работы: `escalated/attemptsExhausted` с подробностью `limit` «3». */
defineParameterType({
  name: "outcome",
  regexp: /`([^`]*)` с подробностью `([^`]*)` «([^»]*)»/,
  transformer: (written: string, field: string, value: string): NamedOutcome => ({
    written,
    field,
    value,
  }),
});

export type NamedVerdict = { ref: string; verdict: string };

/** Проверка `command:npm test` кончилась исходом `pass`. */
defineParameterType({
  name: "checkVerdict",
  regexp: /проверка `([^`]*)` кончилась исходом `([^`]*)`/,
  transformer: (ref: string, verdict: string): NamedVerdict => ({ ref, verdict }),
});

export type NamedFinding = NamedVerdict & { text: string };

/** Проверка `judge:a.md` кончилась исходом `fail` с замечанием «Нет теста». */
defineParameterType({
  name: "checkWithFinding",
  regexp: /проверка `([^`]*)` кончилась исходом `([^`]*)` с замечанием «([^»]*)»/,
  transformer: (ref: string, verdict: string, text: string): NamedFinding => ({
    ref,
    verdict,
    text,
  }),
});

export type NamedCheckFailure = { check: string; reason: string; details: string };

/** Сбой проверки: `judge:a.md` с причиной «нет ответа» и подробностями из строк «раз» и «два». */
defineParameterType({
  name: "checkFailure",
  regexp:
    /`([^`]*)` с причиной «([^»]*)» и подробностями из строк («[^»]*»(?:, «[^»]*»)*(?: и «[^»]*»)?)/,
  transformer: (check: string, reason: string, lines: string): NamedCheckFailure => ({
    check,
    reason,
    details: textsIn(lines).join("\n"),
  }),
});
