import type { TFunction } from "i18next";
import { useState } from "react";
import {
  AskingTrouble,
  type AwaitingKnowledge,
  type AwaitingList,
  type AwaitingTasks,
  type Factory,
  type FactoryDetails,
  Knowledge,
} from "../../observation/contract.ts";
import { describeFactory } from "../factory-names.ts";
import { noAnswer, type OfficeRequests } from "../office-requests.ts";
import type { Wording } from "../wording.ts";
import { describeCount, describeReceipt, describeTrouble } from "./awaiting-texts.ts";
import { describeStatus, type StatusTexts } from "./status-texts.ts";

type FactoryOverviewSettings = {
  /** Фабрики нет, если на странице ни одна не открыта. */
  factory: Factory | undefined;
  /** Сведений нет, пока приложение не прочитало файлы фабрики. */
  details: FactoryDetails["factories"][number] | undefined;
  awaiting: AwaitingTasks[number] | undefined;
  isConnected: boolean;
  requests: Pick<OfficeRequests, "refreshAwaiting">;
  openSettings: () => void;
  wording: Wording;
};

type OpenFactorySettings = FactoryOverviewSettings & { factory: Factory };

type TroubleModel = {
  text: string;
  /** Сообщение самого исполняемого файла. */
  message: string | undefined;
  /** Команда, которая исправит дело. */
  advice: { text: string; command: string } | undefined;
  settings: { text: string; open: () => void } | undefined;
};

type AwaitingModel = {
  countText: string;
  tasks: { id: string; taskNumber: string; title: string; reasonText: string }[];
  /** Чьи это задачи. Без задач пояснять нечего. */
  projectText: string | undefined;
  incompleteText: string | undefined;
  receiptText: string | undefined;
  trouble: TroubleModel | undefined;
};

export type FactoryOverviewModel = {
  status: StatusTexts | undefined;
  awaiting: AwaitingModel;
  refresh: {
    text: string;
    /** Без связи обновить нельзя. */
    act: (() => void) | undefined;
    hintText: string | undefined;
    troubleText: string | undefined;
  };
};

const registerCommand = "gnomish project add";

/** Причины, которые человек исправит в настройках приложения. */
const fixedInSettings: ReadonlySet<AskingTrouble["reason"]> = new Set([
  AskingTrouble.cloneNotChosen,
  AskingTrouble.executableMissing,
  AskingTrouble.executableNotRunnable,
]);

// Requirement: ui/factory-overview / Чего не хватает для задач в ожидании
function toTroubleModel(
  trouble: AskingTrouble,
  { factory, openSettings, wording }: OpenFactorySettings,
): TroubleModel {
  const { t } = wording;
  const { reason } = trouble;
  const settings = { text: t("awaiting.openSettings"), open: openSettings };
  const advice = { text: t("awaiting.registerClone"), command: registerCommand };
  return {
    text: describeTrouble(trouble, factory, wording),
    message: reason === AskingTrouble.failed ? trouble.message || undefined : undefined,
    advice: reason === AskingTrouble.noClones ? advice : undefined,
    settings: fixedInSettings.has(reason) ? settings : undefined,
  };
}

const toTaskModels = ({ tasks }: AwaitingList, t: TFunction): AwaitingModel["tasks"] =>
  tasks.map(({ taskNumber, title, stopReason }, index) => ({
    // Два трекера могут дать задачам один номер, поэтому к номеру добавлено место в списке.
    id: `${index} ${taskNumber}`,
    taskNumber,
    title,
    reasonText: t(`awaiting.stopReason.${stopReason ?? "unknown"}`),
  }));

// Requirement: ui/factory-overview / Список задач в ожидании
function toAwaitingModel(
  knowledge: AwaitingKnowledge,
  settings: OpenFactorySettings,
): AwaitingModel {
  const { factory, wording } = settings;
  const { t } = wording;
  const countText = describeCount(knowledge, wording);
  const trouble = "trouble" in knowledge ? toTroubleModel(knowledge.trouble, settings) : undefined;
  if (knowledge.state === Knowledge.notYet || knowledge.state === Knowledge.unknown) {
    return {
      countText,
      tasks: [],
      projectText: undefined,
      incompleteText: undefined,
      receiptText: undefined,
      trouble,
    };
  }
  const { list } = knowledge;
  return {
    countText,
    tasks: toTaskModels(list, t),
    projectText:
      list.tasks.length > 0 ? t("awaiting.ofProject", { project: factory.project }) : undefined,
    incompleteText: list.mayBeIncomplete ? t("awaiting.mayBeIncomplete") : undefined,
    receiptText: describeReceipt(knowledge, wording),
    trouble,
  };
}

// Requirement: ui/factory-overview / Кнопка обновления
/** Что человек видит о выбранной фабрике: её состояние и задачи, которые его ждут. */
export function useFactoryOverview(
  settings: FactoryOverviewSettings,
): FactoryOverviewModel | undefined {
  const { factory, details, awaiting, isConnected, requests, wording } = settings;
  const { t } = wording;
  /** Фабрика, на просьбу обновить которую приложение не ответило. */
  const [unanswered, setUnanswered] = useState<Factory>();
  if (!factory) return undefined;

  const refresh = async () => {
    const { outcome } = await requests.refreshAwaiting(factory);
    setUnanswered(outcome === noAnswer ? factory : undefined);
  };
  return {
    status: details && describeStatus(details.report, describeFactory(factory), wording),
    awaiting: toAwaitingModel(awaiting?.knowledge ?? { state: Knowledge.notYet }, {
      ...settings,
      factory,
    }),
    refresh: {
      text: awaiting?.isAsking ? t("awaiting.refreshing") : t("awaiting.refresh"),
      act: isConnected ? () => void refresh() : undefined,
      hintText: isConnected ? undefined : t("connection.neededForRefresh"),
      troubleText: unanswered === factory ? t("awaiting.noAnswer") : undefined,
    },
  };
}
