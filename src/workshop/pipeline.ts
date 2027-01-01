import type { ValueOf } from "../shared/named-values.ts";
import { repeatedIn } from "../shared/repeated-values.ts";

/** Кто выполняет работу этапа. */
export const ExecutorKind = {
  agent: "agent",
  command: "command",
  program: "program",
  unknown: "unknown",
} as const;

export type StageExecutor =
  /** Имя и модель равны `null`, если автор конвейера их не назвал. */
  | { kind: typeof ExecutorKind.agent; name: string | null; model: string | null }
  | { kind: typeof ExecutorKind.command }
  | { kind: typeof ExecutorKind.program; name: string }
  /** Такого вида приложение не знает и называет его словом фабрики. */
  | { kind: typeof ExecutorKind.unknown; word: string };

/** Запись файла этапа, для которой у приложения нет своего понятия. */
export type LawSetting = {
  name: string;
  /** Значение по частям. У пустого значения частей нет. */
  values: string[];
  /** Слова автора конвейера о настройке, с переносами строк. */
  comment: string | null;
};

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

/** Как судья ведёт оценку. Чего автор конвейера не назвал, то равно `null`. */
export type Judgement = {
  executor: StageExecutor | null;
  votes: number | null;
  /** Путь к критериям от папки закона. */
  criteriaPath: string | null;
};

/** Одна проверка этапа. */
export type Check = {
  /** Слова автора конвейера о проверке целиком, с переносами строк. */
  comment: string | null;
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
  /** Есть только у проверки, которую ведёт судья. */
  judgement: Judgement | null;
  settings: LawSetting[];
};

/** Кто и по каким правилам отвечает на вопросы гнома-работника. */
export type Arbiter = {
  executor: StageExecutor | null;
  decisionLimit: number | null;
  /** Путь к правилам от папки закона. */
  rulesPath: string | null;
  settings: LawSetting[];
};

/** Чего автор конвейера не назвал, то равно `null`. */
export type Stage = {
  name: string;
  purpose: string | null;
  executor: StageExecutor;
  executorSettings: LawSetting[];
  attemptLimit: number | null;
  /** Путь к инструкции работника от папки закона. */
  instructionsPath: string | null;
  checks: Check[];
  arbiter: Arbiter | null;
  hasCheckpoint: boolean;
  /** Настройки самого этапа, а не исполнителя, проверок и арбитра. */
  settings: LawSetting[];
};

export type Pipeline = { stages: Stage[] };

/** Проверка, какой её описала фабрика. Кто её ведёт и как она названа, решает «Цех». */
export type DescribedCheck = Omit<Check, "label" | "keeper">;

const longestCommandLabel = 80;
const ellipsis = "…";
/** Первое предложение: `Версия 1.18 собирается` из `Версия 1.18 собирается. Остальное потом`. */
const firstSentence = /^(.*?)(\.(\s|$)|$)/s;

/** Перенос строки вместе с отступами вокруг него. Название всегда стоит одной строкой. */
const lineBreak = /\s*\n\s*/g;

const labelFromComment = (comment: string) =>
  firstSentence.exec(comment.trim().replaceAll(lineBreak, " "))?.[1] || null;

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
export function createCheck(described: DescribedCheck): Check {
  const { kind, command, comment } = described;
  return {
    ...described,
    label: labelFromComment(comment ?? "") ?? labelFromCommand(command ?? ""),
    keeper: kind && keeperOf(kind),
  };
}

// Requirement: workshop/pipeline / Порядок этапов
/** Этап, который назван больше одного раза. В конвейере такого быть не может. */
export const findRepeatedStage = (names: readonly string[]): string | undefined =>
  repeatedIn(names)[0];
