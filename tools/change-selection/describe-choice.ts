import type { FailedChoice } from "./choose-by-change.ts";
import type { Choice } from "./choose-capabilities.ts";

/** Сколько сценариев в каждой возможности. */
type Counts = ReadonlyMap<string, number>;

const sum = (counts: Iterable<number>) => [...counts].reduce((total, count) => total + count, 0);

function describeCapabilities(capabilities: string[], counts: Counts): string {
  const chosen = sum(capabilities.map((capability) => counts.get(capability) ?? 0));
  const names = capabilities.length > 0 ? `. Возможности: ${capabilities.join(", ")}` : "";
  return `${chosen} из ${sum(counts.values())}${names}`;
}

function describe(choice: Choice | FailedChoice, counts: Counts): string {
  const all = `все ${sum(counts.values())}, потому что`;
  switch (choice.kind) {
    case "some":
      return describeCapabilities(choice.capabilities, counts);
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
export const describeChoice = (choice: Choice | FailedChoice, counts: Counts): string =>
  `Сценарии по правке: ${describe(choice, counts)}\n`;

/** Возможности, сценарии которых нужно выполнить. Если нужны все, списка нет. */
export function chosenCapabilities(choice: Choice | FailedChoice): string[] | undefined {
  switch (choice.kind) {
    case "some":
      return choice.capabilities;
    case "documentsOnly":
    case "noChanges":
      return [];
    case "all":
    case "failed":
      return undefined;
  }
}
