import type { TFunction } from "i18next";
import {
  type Arbiter,
  type Check,
  CheckKeeper,
  type LawSetting,
  type Stage,
} from "../../workshop/pipeline.ts";
import { describeCheckKind, nameCheck } from "../check-name.ts";
import {
  describeArbiter,
  describeJudgement,
  describeQualityControl,
  describeWorker,
} from "./executor-line.ts";
import type { LawTextModel } from "./law-text-view-model.ts";

/** Слова интерфейса и текст закона из файла с таким путём. */
export type StageTelling = { t: TFunction; describeText: (path: string) => LawTextModel };

/** Раздел окна, проверка в нём или вложенный блок. Всё это сворачивается одинаково. */
export type Fold = {
  /** Имя, по которому окно помнит, развёрнут ли блок: `worker/settings`. */
  id: string;
  title: string;
  /** Строка в заголовке, которая видна и у свёрнутого блока. */
  line: string;
  /** Дальше идёт содержимое в том порядке, в котором его видит человек. */
  words: string[];
  command: { title: string; text: string } | undefined;
  settings: LawSetting[];
  lawText: LawTextModel | undefined;
  blocks: Fold[];
};

/** Раздел или блок, в котором есть только названное. */
export const createFold = (id: string, title: string, content: Partial<Fold>): Fold => ({
  id,
  title,
  line: "",
  words: [],
  command: undefined,
  settings: [],
  lawText: undefined,
  blocks: [],
  ...content,
});

// Requirement: ui/stage-window / Настройки и комментарии автора
const settingsBlock = (owner: string, settings: LawSetting[], t: TFunction): Fold[] =>
  settings.length > 0
    ? [createFold(`${owner}/settings`, t("stageWindow.settings"), { settings })]
    : [];

/** Блок с текстом закона. Если автор не назвал файл, блока нет. */
const textBlock = (
  id: string,
  title: string,
  path: string | null | undefined,
  { describeText }: StageTelling,
): Fold[] => (path ? [createFold(id, title, { lawText: describeText(path) })] : []);

// Requirement: ui/stage-window / Раздел «Гном-работник»
function workerSection(stage: Stage, telling: StageTelling): Fold {
  const { t } = telling;
  const id = "worker";
  const blocks = [
    ...settingsBlock(id, stage.executorSettings, t),
    ...textBlock(
      `${id}/instructions`,
      t("stageWindow.instructions"),
      stage.instructionsPath,
      telling,
    ),
  ];
  return createFold(id, t("stageWindow.worker"), {
    line: describeWorker(stage, t),
    words: blocks.length === 0 ? [t("stageWindow.nothingAboutWorker")] : [],
    blocks,
  });
}

function describeKeeper({ keeper, kindWord }: Check, t: TFunction): string {
  switch (keeper) {
    case CheckKeeper.kitten:
    case CheckKeeper.judge:
      return t(`stageWindow.keeper.${keeper}`);
    case null:
      return t("stageWindow.keeper.unknown", { word: kindWord });
  }
}

/** Исполнитель оценки или вид проверки. У проверки командой вид виден по самой команде. */
function describeCheckWork(check: Check, t: TFunction): string | undefined {
  if (check.judgement) return describeJudgement(check.judgement, t);
  if (check.command !== null) return undefined;
  return check.kind
    ? describeCheckKind(check, t)
    : t("pipeline.unknownKind", { word: check.kindWord });
}

// Requirement: ui/stage-window / Развёрнутая проверка
function describeCheck(check: Check, place: number, telling: StageTelling): Fold {
  const { t } = telling;
  const id = `checks/${place}`;
  const { comment, command, isAdvisory, judgement, settings } = check;
  const name = nameCheck(check, t);
  const named = { number: place + 1, keeper: describeKeeper(check, t) };
  const title = name
    ? t("stageWindow.check", { ...named, name })
    : t("stageWindow.namelessCheck", named);
  return createFold(id, title, {
    line: isAdvisory ? t("pipeline.advisory") : "",
    words: [comment, describeCheckWork(check, t)].filter((words) => typeof words === "string"),
    command: command === null ? undefined : { title: t("stageWindow.command"), text: command },
    blocks: [
      ...settingsBlock(id, settings, t),
      ...textBlock(`${id}/criteria`, t("stageWindow.criteria"), judgement?.criteriaPath, telling),
    ],
  });
}

// Requirement: ui/stage-window / Раздел «Контроль качества»
const qualitySection = ({ checks }: Stage, telling: StageTelling): Fold => {
  const { t } = telling;
  return createFold("checks", t("stageWindow.qualityControl"), {
    line: describeQualityControl(checks, t),
    words: checks.length === 0 ? [t("stageWindow.noChecks")] : [],
    blocks: checks.map((check, place) => describeCheck(check, place, telling)),
  });
};

// Requirement: ui/stage-window / Раздел «Гном-арбитр»
function arbiterSection(arbiter: Arbiter, telling: StageTelling): Fold {
  const { t } = telling;
  const id = "arbiter";
  return createFold(id, t("stageWindow.arbiter"), {
    line: describeArbiter(arbiter, t),
    blocks: [
      ...settingsBlock(id, arbiter.settings, t),
      ...textBlock(`${id}/rules`, t("stageWindow.rules"), arbiter.rulesPath, telling),
    ],
  });
}

// Requirement: ui/stage-window / Разделы окна
export function describeSections(stage: Stage, telling: StageTelling): Fold[] {
  const { t } = telling;
  const { purpose, arbiter, settings } = stage;
  return [
    ...(purpose ? [createFold("purpose", t("stageWindow.purpose"), { words: [purpose] })] : []),
    workerSection(stage, telling),
    qualitySection(stage, telling),
    ...(arbiter ? [arbiterSection(arbiter, telling)] : []),
    ...(settings.length > 0
      ? [createFold("settings", t("stageWindow.stageSettings"), { settings })]
      : []),
  ];
}

/** Имена всех разделов и вложенных в них блоков. */
export const listFolds = (folds: readonly Fold[]): string[] =>
  folds.flatMap(({ id, blocks }) => [id, ...listFolds(blocks)]);
