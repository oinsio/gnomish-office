import type { Scenario } from "../scenarios/scenario-selection.ts";
import type { ChoiceByChange } from "./choose-by-change.ts";

function describeCapabilities(capabilities: string[], runnable: Scenario[]): string {
  const chosen = runnable.filter(({ capability }) => capabilities.includes(capability)).length;
  const names = capabilities.length > 0 ? `. Возможности: ${capabilities.join(", ")}` : "";
  return `${chosen} из ${runnable.length}${names}`;
}

function describe(choice: ChoiceByChange, runnable: Scenario[]): string {
  const all = `все ${runnable.length}, потому что`;
  switch (choice.kind) {
    case "some":
      return describeCapabilities(choice.capabilities, runnable);
    case "all":
      return `${all} ${choice.because.isDeleted ? "удалён" : "изменён"} ${choice.because.path}`;
    case "failed":
      return `${all} отбор не удался: ${choice.reason}`;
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
