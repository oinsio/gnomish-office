import { Knowledge } from "../../observation/contract.ts";
import type { SharedFile, SharedInstructions } from "../../observation/law-contract.ts";
import { describeLawText, describeLawTrouble, type LawTelling } from "./law-text-view-model.ts";
import { createFold, type Fold } from "./stage-sections-view-model.ts";
import type { SharedAnswer } from "./window-tabs.ts";

/** Вкладка «Общие инструкции»: слова над списком и файлы по группам агентов. */
export type SharedTabModel = {
  notes: string[];
  /** Группа агента. Каждый её файл сворачивается так же, как блок этапа. */
  groups: { title: string; files: Fold[] }[];
};

/** Имя, по которому окно помнит, развёрнут ли файл: `shared/CLAUDE.md`. */
const foldId = (path: string) => `shared/${path}`;

// Requirement: ui/stage-window / Развёрнутая общая инструкция
function describeFile({ path, text, loadedWith }: SharedFile, telling: LawTelling): Fold {
  const { t } = telling;
  const described = describeLawText(path, text, telling);
  // Общие инструкции законом не называются, поэтому и слова на время загрузки у них свои.
  const lawText =
    "formatted" in described
      ? { ...described, loadingText: t("stageWindow.shared.reading") }
      : described;
  return createFold(foldId(path), path, {
    line: loadedWith ? t("stageWindow.shared.loadedWith", { files: loadedWith.join(", ") }) : "",
    lawText,
  });
}

type KnownShared = Extract<SharedInstructions, { state: typeof Knowledge.known }>;

// Requirement: ui/stage-window / Пометки на вкладке
/** Слова над списком: общие инструкции не закон, а о незнакомом агенте приложение не гадает. */
function describeNotes(shared: KnownShared, lawAgents: readonly string[], { t }: LawTelling) {
  const unknownAgents = lawAgents
    .filter((name) => !shared.knownAgents.includes(name))
    .map((name) => t("stageWindow.shared.unknownAgent", { name }));
  return shared.agents.length > 0
    ? [t("stageWindow.shared.notLaw"), ...unknownAgents]
    : [...unknownAgents, t("stageWindow.shared.none")];
}

// Requirement: ui/stage-window / Вкладка «Общие инструкции»
/** `lawAgents` называет агентов, которых упоминает закон. */
export function describeSharedTab(
  answer: SharedAnswer,
  lawAgents: readonly string[],
  telling: LawTelling,
): SharedTabModel {
  const { t } = telling;
  if (!answer) return { notes: [t("stageWindow.shared.reading")], groups: [] };
  if (!("state" in answer)) return { notes: [t("stageWindow.trouble.noAnswer")], groups: [] };
  if (answer.state !== Knowledge.known) {
    return { notes: describeLawTrouble("", answer.trouble, t), groups: [] };
  }
  return {
    notes: describeNotes(answer, lawAgents, telling),
    groups: answer.agents.map(({ agent, files }) => ({
      title: t("stageWindow.shared.agent", { name: agent }),
      files: files.map((file) => describeFile(file, telling)),
    })),
  };
}

/** Имена всех файлов вкладки, которые можно развернуть. */
export const listSharedFolds = ({ groups }: SharedTabModel): string[] =>
  groups.flatMap(({ files }) => files.map(({ id }) => id));
