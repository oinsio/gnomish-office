import { fullName, type Scenario } from "../scenarios/scenario-selection.ts";
import { describeChange } from "./changed-files.ts";
import { type ChoiceByChange, withSamples } from "./choose-by-change.ts";
import type { ChosenByEdit } from "./choose-scenarios.ts";

function describeSome(choice: ChosenByEdit, runnable: Scenario[]): string {
  const { linked, unknown } = choice;
  const capabilities = runnable
    .filter(({ capability, name }) => linked.includes(fullName(capability, name)))
    .map(({ capability }) => capability);
  const names = [...new Set(capabilities)].sort();

  const parts = [`${withSamples(choice, runnable).length} из ${runnable.length}`];
  if (names.length > 0) parts.push(`Возможности: ${names.join(", ")}`);
  if (unknown) {
    const where = names.length > 0 ? "Из остальных" : "Из каждой возможности";
    parts.push(
      `${where} по одному, потому что ${describeChange(unknown)}`,
      "Все сценарии выполнит проверка перед отправкой",
    );
  }
  return parts.join(". ");
}

function describe(choice: ChoiceByChange, runnable: Scenario[]): string {
  switch (choice.kind) {
    case "some":
      return describeSome(choice, runnable);
    case "failed":
      return `все ${runnable.length}, потому что отбор не удался: ${choice.reason}`;
    case "documentsOnly":
      return "не нужны, изменены только документы";
    case "noChanges":
      return "не нужны, правок нет";
  }
}

// Requirement: tooling/check-layers / Сообщение об отборе
/** Говорит, какие сценарии выбраны и почему. */
export const describeChoice = (choice: ChoiceByChange, runnable: Scenario[]): string =>
  `Сценарии по правке: ${describe(choice, runnable)}\n`;
