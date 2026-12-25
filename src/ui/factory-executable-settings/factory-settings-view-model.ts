import type { TFunction } from "i18next";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import {
  AskingTrouble,
  type ExecutableChange,
  ExecutableOutcome,
  ExecutablePresence,
  type FactoryExecutable,
} from "../../observation/contract.ts";
import { type ChoiceListModel, useChoiceList } from "../choice-list/choice-list-view-model.ts";
import { describeFactory, type NamedFactory } from "../factory-names.ts";
import { describeTrouble } from "../factory-overview/awaiting-texts.ts";
import { type NoAnswer, noAnswer, type OfficeRequests } from "../office-requests.ts";

type FactorySettings = {
  named: NamedFactory;
  executable: FactoryExecutable;
  /** Есть ли связь и цел ли файл с выбором человека. */
  isChangeable: boolean;
  requests: Pick<OfficeRequests, "chooseClone" | "choosePath">;
};

export type FactorySettingsModel = {
  name: string;
  /** Списка нет, если у проекта нет клонов. */
  clones: ChoiceListModel | undefined;
  pathField: {
    caption: string;
    text: string;
    type: (text: string) => void;
    submitText: string;
    submit: (() => void) | undefined;
  };
  /** Полный путь, по которому приложение ищет исполняемый файл. */
  location: { caption: string; path: string } | undefined;
  foundText: string | undefined;
  /** Чего не хватает, чтобы запускать исполняемый файл. */
  troubleTexts: string[];
  refusalText: string | undefined;
};

/** Почему выбор не сохранился. Если сохранился, текста нет. */
function describeRefusal(change: ExecutableChange | NoAnswer, t: TFunction): string | undefined {
  switch (change.outcome) {
    case ExecutableOutcome.changed:
      return undefined;
    case ExecutableOutcome.refused:
      return t(`executables.refusal.${change.reason}`);
    case ExecutableOutcome.notSaved:
      return t("executables.refusal.notSaved", { file: change.file });
    case ExecutableOutcome.fileBroken:
      return t("executables.fileBroken", { file: change.file });
    case noAnswer:
      return t("executables.refusal.noAnswer");
  }
}

function findCloneTroubles({ clones, clone }: FactoryExecutable): AskingTrouble[] {
  if (clones.length === 0) return [{ reason: AskingTrouble.noClones }];
  return clone === null ? [{ reason: AskingTrouble.cloneNotChosen }] : [];
}

function findFileTroubles({ location }: FactoryExecutable): AskingTrouble[] {
  if (!location) return [];
  const { path, presence } = location;
  switch (presence) {
    case ExecutablePresence.found:
      return [];
    case ExecutablePresence.missing:
      return [{ reason: AskingTrouble.executableMissing, path }];
    case ExecutablePresence.notRunnable:
      return [{ reason: AskingTrouble.executableNotRunnable, path }];
  }
}

/** Всё, что человеку нужно исправить. Для запроса о задачах хватает первой причины, а здесь видны все. */
const findTroubles = (executable: FactoryExecutable): AskingTrouble[] => [
  ...findCloneTroubles(executable),
  ...findFileTroubles(executable),
];

// Requirement: ui/factory-executable-settings / Выбор клона в настройках
// Requirement: ui/factory-executable-settings / Путь к исполняемому файлу в настройках
// Requirement: ui/factory-executable-settings / Отказ в настройках фабрики
/** Клон одной фабрики и путь к её исполняемому файлу. */
export function useFactorySettings(settings: FactorySettings): FactorySettingsModel {
  const { named, executable, isChangeable, requests } = settings;
  const { factory, name } = named;
  const { clones, clone, path, location } = executable;
  const { t } = useTranslation();
  /** Набранный, но ещё не сохранённый путь. Новые сведения о фабрике его не стирают. */
  const [draft, setDraft] = useState<string>();
  const [lastChange, setLastChange] = useState<ExecutableChange | NoAnswer>();

  const chooseClone = async (chosen: string) =>
    setLastChange(await requests.chooseClone(factory, chosen));
  const savePath = async (typed: string) => {
    const change = await requests.choosePath(factory, typed);
    setLastChange(change);
    if (change.outcome !== ExecutableOutcome.changed) return;
    // Пока приложение отвечало, человек мог начать вводить другой путь. Его не стираем.
    setDraft((current) => (current === typed ? undefined : current));
  };
  const cloneList = useChoiceList({
    caption: t("executables.clone"),
    placeholder: t("executables.chooseClone"),
    choices: clones.map((path) => ({ id: path, text: path, searchTexts: [path] })),
    chosenId: clone ?? undefined,
    onChoose: (chosen) => void chooseClone(chosen),
    isChangeable,
  });
  const text = draft ?? path;

  return {
    name,
    clones: clones.length > 0 ? cloneList : undefined,
    pathField: {
      caption: t("executables.path"),
      text,
      type: setDraft,
      submitText: t("executables.save"),
      submit: isChangeable ? () => void savePath(text) : undefined,
    },
    location: location ? { caption: t("executables.location"), path: location.path } : undefined,
    foundText:
      location?.presence === ExecutablePresence.found
        ? t("executables.found", { name: describeFactory(factory) })
        : undefined,
    troubleTexts: findTroubles(executable).map((trouble) =>
      describeTrouble(trouble, factory, { t }),
    ),
    refusalText: lastChange && describeRefusal(lastChange, t),
  };
}
