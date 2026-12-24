import { useLayoutEffect } from "react";
import { useTranslation } from "react-i18next";
import { type StoreApi, useStore } from "zustand";
import type { FactoryList } from "../../observation/contract.ts";
import type { Temporal } from "../../shared/clock.ts";
import type { OfficeRequests } from "../office-requests.ts";
import { type FactoryChoiceModel, useFactoryChoice } from "./factory-choice-view-model.ts";
import { type SearchPlacesModel, useSearchPlaces } from "./search-places-view-model.ts";
import { findOpening, type SelectedFactoryState } from "./selected-factory.ts";

/** Список фабрик, время его получения и то, есть ли сейчас связь с приложением. */
export type ReceivedList = {
  list: FactoryList;
  receivedAt: Temporal.Instant;
  isConnected: boolean;
};

type MainPageSettings = {
  received: ReceivedList;
  requests: OfficeRequests;
  /** Часовой пояс, в котором человек видит время. */
  timeZone: string;
  selectedFactory: StoreApi<SelectedFactoryState>;
};

export type MainPageModel = {
  staleText: string | undefined;
  factoryChoice: FactoryChoiceModel;
  searchPlaces: SearchPlacesModel;
};

// Requirement: app/connection / Последние сведения без связи
/** Предупреждает, что сведения могли устареть. Пока связь есть, предупреждать не о чем. */
function useStaleText({ receivedAt, isConnected }: ReceivedList, timeZone: string) {
  const { t, i18n } = useTranslation();
  if (isConnected) return undefined;
  const time = receivedAt.toLocaleString(i18n.language, {
    timeZone,
    hour: "2-digit",
    minute: "2-digit",
  });
  return t("connection.stale", { time });
}

/** Главная страница: какая фабрика открыта и где приложение их ищет. */
export function useMainPage(settings: MainPageSettings): MainPageModel {
  const { received, requests, timeZone, selectedFactory } = settings;
  const { list, isConnected } = received;
  const { selected, choose, acceptFound } = useStore(selectedFactory);
  useLayoutEffect(() => acceptFound(list.factories), [list, acceptFound]);

  return {
    staleText: useStaleText(received, timeZone),
    factoryChoice: useFactoryChoice({
      list,
      opening: findOpening(selected, list.factories),
      onChoose: choose,
    }),
    searchPlaces: useSearchPlaces({ list, isConnected, requests }),
  };
}
