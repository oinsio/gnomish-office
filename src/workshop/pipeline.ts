import type { ValueOf } from "../shared/named-values.ts";

/** Кто выполняет работу этапа. */
export const ExecutorKind = {
  agent: "agent",
  command: "command",
  program: "program",
  unknown: "unknown",
} as const;

export type StageExecutor =
  | { kind: typeof ExecutorKind.agent }
  | { kind: typeof ExecutorKind.command }
  | { kind: typeof ExecutorKind.program; name: string }
  /** Такого вида приложение не знает и называет его словом фабрики. */
  | { kind: typeof ExecutorKind.unknown; word: string };

/** Как ведётся проверка. */
export const CheckKind = {
  judgement: "judgement",
  command: "command",
  builtIn: "builtIn",
  external: "external",
  /** Проверку выполняет отдельный исполнитель, подключённый к фабрике. */
  separate: "separate",
} as const;
export type CheckKind = ValueOf<typeof CheckKind>;

export const CheckKeeper = { judge: "judge", kitten: "kitten" } as const;
export type CheckKeeper = ValueOf<typeof CheckKeeper>;

/** Одна проверка этапа. */
export type Check = {
  /** `null`, если нет ни комментария, ни команды. */
  label: string | null;
  /** `null`, если такого вида приложение не знает. */
  kind: CheckKind | null;
  /** Вид проверки словом фабрики. */
  kindWord: string;
  /** `null`, если неизвестно, кто ведёт проверку. */
  keeper: CheckKeeper | null;
  command: string | null;
  /** Имя, которое проверке дала фабрика. */
  givenName: string | null;
  /** Неудача такой проверки задачу не останавливает. */
  isAdvisory: boolean;
};

export type Stage = {
  name: string;
  executor: StageExecutor;
  checks: Check[];
  hasArbiter: boolean;
  hasCheckpoint: boolean;
};

export type Pipeline = { stages: Stage[] };

/** Проверка, какой её описала фабрика. Кто её ведёт и как она названа, решает «Цех». */
export type DescribedCheck = Omit<Check, "label" | "keeper"> & {
  /** Комментарий над проверкой, строки соединены пробелом. */
  comment: string | null;
};

const longestCommandLabel = 80;
const ellipsis = "…";
/** Первое предложение: `Версия 1.18 собирается` из `Версия 1.18 собирается. Остальное потом`. */
const firstSentence = /^(.*?)(\.(\s|$)|$)/s;

const labelFromComment = (comment: string) => firstSentence.exec(comment.trim())?.[1] || null;

function labelFromCommand(command: string): string | null {
  const line = command.split("\n").find((candidate) => candidate.trim() !== "");
  if (line === undefined) return null;
  const letters = [...line.trim()];
  if (letters.length <= longestCommandLabel) return letters.join("");
  return `${letters.slice(0, longestCommandLabel - 1).join("")}${ellipsis}`;
}

function keeperOf(kind: CheckKind): CheckKeeper {
  switch (kind) {
    case CheckKind.judgement:
      return CheckKeeper.judge;
    case CheckKind.command:
    case CheckKind.builtIn:
    case CheckKind.external:
    case CheckKind.separate:
      return CheckKeeper.kitten;
  }
}

// Requirement: workshop/pipeline / Кто ведёт проверку
// Requirement: workshop/pipeline / Название проверки
export function createCheck({ comment, ...described }: DescribedCheck): Check {
  const { kind, command } = described;
  return {
    ...described,
    label: labelFromComment(comment ?? "") ?? labelFromCommand(command ?? ""),
    keeper: kind && keeperOf(kind),
  };
}

// Requirement: workshop/pipeline / Порядок этапов
/** Этап, который назван больше одного раза. В конвейере такого быть не может. */
export const findRepeatedStage = (names: readonly string[]): string | undefined =>
  names.find((name, index) => names.indexOf(name) !== index);
