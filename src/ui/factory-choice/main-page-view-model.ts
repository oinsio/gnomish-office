import { useEffect, useLayoutEffect } from "react";
import { type StoreApi, useStore } from "zustand";
import {
  type AwaitingTasks,
  type Factory,
  type FactoryDetails,
  type FactoryList,
  isSameFactory,
  Knowledge,
} from "../../observation/contract.ts";
import type { TaskDocuments } from "../../observation/documents-contract.ts";
import type { StageLaws } from "../../observation/law-contract.ts";
import type { Pipelines } from "../../observation/pipeline-contract.ts";
import type { TaskLaws } from "../../observation/task-law-contract.ts";
import type { SceneAccess } from "../../scene/scene-access.ts";
import type { Clock, Temporal } from "../../shared/clock.ts";
import { describeFactory } from "../factory-names.ts";
import { describeShortCount } from "../factory-overview/awaiting-texts.ts";
import {
  type FactoryOverviewModel,
  useFactoryOverview,
} from "../factory-overview/factory-overview-view-model.ts";
import { describeStatus } from "../factory-overview/status-texts.ts";
import { describeTabTitle } from "../factory-overview/tab-title.ts";
import type { OfficeRequests } from "../office-requests.ts";
import { describeTime, useWording, type Wording } from "../wording.ts";
import {
  useWorkshopEntry,
  type WorkshopEntryModel,
} from "../workshop/workshop-entry-view-model.ts";
import { type FactoryChoiceModel, useFactoryChoice } from "./factory-choice-view-model.ts";
import { type SearchPlacesModel, useSearchPlaces } from "./search-places-view-model.ts";
import { findOpening, OpeningState, type SelectedFactoryState } from "./selected-factory.ts";

/** Последние сведения от приложения и то, есть ли сейчас с ним связь. */
export type ReceivedNews = {
  list: FactoryList;
  /** Когда пришёл список. */
  receivedAt: Temporal.Instant;
  /** Сведений о фабриках нет, пока приложение не прочитало их файлы. */
  details: FactoryDetails | undefined;
  awaiting: AwaitingTasks | undefined;
  /** Конвейеров нет, пока приложение не прочитало свои настройки. */
  pipelines: Pipelines | undefined;
  /** Документы задач, карточки которых открыты. */
  documents: TaskDocuments | undefined;
  /** Тексты этапов, окна которых открыты. */
  laws: StageLaws | undefined;
  /** Законы задач в работе у фабрик, окно этапа которых открыто. */
  taskLaws: TaskLaws | undefined;
  isConnected: boolean;
};

type MainPageSettings = {
  news: ReceivedNews;
  requests: OfficeRequests;
  clock: Clock;
  selectedFactory: StoreApi<SelectedFactoryState>;
  scene: SceneAccess;
  openSettings: () => void;
  enterWorkshop: (factory: Factory) => void;
};

export type MainPageModel = {
  tabTitle: string;
  staleText: string | undefined;
  factoryChoice: FactoryChoiceModel;
  /** Вход в цех выбранной фабрики. */
  workshopEntry: WorkshopEntryModel | undefined;
  /** Сведения о выбранной фабрике. */
  overview: FactoryOverviewModel | undefined;
  searchPlaces: SearchPlacesModel;
};

// Requirement: app/connection / Последние сведения без связи
/** Предупреждает, что сведения могли устареть. Пока связь есть, предупреждать не о чем. */
function describeStaleness({ receivedAt, isConnected }: ReceivedNews, wording: Wording) {
  if (isConnected) return undefined;
  return wording.t("connection.stale", { time: describeTime(receivedAt, wording) });
}

const isAbout = (factory: Factory) => (known: { factory: Factory }) =>
  isSameFactory(known.factory, factory);

/** Состояние фабрики и число задач в ожидании для строки списка. */
const describeInList = (
  { details, awaiting }: ReceivedNews,
  factory: Factory,
  wording: Wording,
): string[] => {
  const known = details?.factories.find(isAbout(factory));
  const knowledge = awaiting?.find(isAbout(factory))?.knowledge ?? { state: Knowledge.notYet };
  const status = known && describeStatus(known.report, describeFactory(factory), wording).text;
  return [...(status ? [status] : []), describeShortCount(knowledge, wording)];
};

/** Главная страница: какая фабрика открыта, что о ней известно и где приложение ищет фабрики. */
export function useMainPage(settings: MainPageSettings): MainPageModel {
  const { news, requests, clock, selectedFactory, scene, openSettings, enterWorkshop } = settings;
  const { list, details, awaiting, pipelines, isConnected } = news;
  const { showFactory } = requests;
  const wording = useWording(clock);
  const { selected, choose, acceptFound } = useStore(selectedFactory);
  useLayoutEffect(() => acceptFound(list.factories), [list, acceptFound]);

  const opening = findOpening(selected, list.factories, list.hidden);
  const factory = opening.state === OpeningState.open ? opening.factory : undefined;
  useEffect(() => showFactory(factory), [factory, showFactory]);

  const known = factory && awaiting?.find(isAbout(factory));
  return {
    tabTitle: describeTabTitle(known?.knowledge),
    staleText: describeStaleness(news, wording),
    factoryChoice: useFactoryChoice({
      list,
      opening,
      onChoose: choose,
      openSettings,
      describe: (listed) => describeInList(news, listed, wording),
    }),
    workshopEntry: useWorkshopEntry({ factory, pipelines, scene, enterWorkshop, openSettings }),
    overview: useFactoryOverview({
      factory,
      details: factory && details?.factories.find(isAbout(factory)),
      awaiting: known,
      isConnected,
      requests,
      openSettings,
      wording,
    }),
    searchPlaces: useSearchPlaces({ list, isConnected, requests }),
  };
}
