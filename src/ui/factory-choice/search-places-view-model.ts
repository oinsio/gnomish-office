import type { TFunction } from "i18next";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import {
  Availability,
  type FactoryList,
  type PlaceChange,
  PlaceOutcome,
  type SearchPlace,
} from "../../observation/contract.ts";
import { type NoAnswer, noAnswer, type OfficeRequests } from "../office-requests.ts";
import { type FolderDialogModel, useFolderDialog } from "./folder-dialog-view-model.ts";

type SearchPlacesSettings = {
  list: FactoryList;
  isConnected: boolean;
  requests: OfficeRequests;
};

/** Действие, которое сейчас может быть недоступно. Тогда его нет, а кнопка остаётся на месте. */
type ButtonAction = (() => void) | undefined;

type PlaceModel = {
  path: string;
  troubleText: string | undefined;
  unreadableFolders: { path: string; text: string }[];
  /** Место по умолчанию убрать нельзя, поэтому у него такого действия нет. */
  removal: { text: string; label: string; act: ButtonAction } | undefined;
};

export type SearchPlacesModel = {
  title: string;
  places: PlaceModel[];
  brokenFileText: string | undefined;
  pathField: {
    caption: string;
    example: string;
    text: string;
    type: (text: string) => void;
    submitText: string;
    submit: ButtonAction;
  };
  refusalText: string | undefined;
  pickFolder: { text: string; act: ButtonAction };
  hintText: string | undefined;
  dialog: FolderDialogModel | undefined;
};

const examplePath = "~/.gnomish";

/** Почему место не изменилось. Если изменилось, текста нет. */
function describeRefusal(change: PlaceChange | NoAnswer, t: TFunction): string | undefined {
  switch (change.outcome) {
    case PlaceOutcome.changed:
      return undefined;
    case PlaceOutcome.refused:
      return t(`places.refusal.${change.reason}`);
    case PlaceOutcome.notSaved:
      return t("places.refusal.notSaved", { file: change.file });
    case PlaceOutcome.fileBroken:
      return t("places.fileBroken", { file: change.file });
    case noAnswer:
      return t("places.refusal.noAnswer");
  }
}

function toPlaceModel(place: SearchPlace, t: TFunction, remove: ButtonAction): PlaceModel {
  const { home, isDefault, availability, unreadableFolders } = place;
  const removal = {
    text: t("places.remove"),
    label: t("places.removePlace", { path: home }),
    act: remove,
  };
  return {
    path: home,
    troubleText:
      availability === Availability.available
        ? undefined
        : t(`places.availability.${availability}`),
    unreadableFolders: unreadableFolders.map((path) => ({
      path,
      text: t("places.unreadableFolder", { path }),
    })),
    removal: isDefault ? undefined : removal,
  };
}

/** Просьбы изменить места, введённый путь и причина последнего отказа. */
function usePlaceChanges({ addPlace, removePlace }: OfficeRequests) {
  const [path, setPath] = useState("");
  const [lastChange, setLastChange] = useState<PlaceChange | NoAnswer>();

  const add = async (added: string) => {
    setPath(added);
    const change = await addPlace(added);
    setLastChange(change);
    if (change.outcome !== PlaceOutcome.changed) return;
    // Пока приложение отвечало, человек мог начать вводить другой путь. Его не стираем.
    setPath((current) => (current === added ? "" : current));
  };
  const remove = async (home: string) => setLastChange(await removePlace(home));
  return { path, setPath, lastChange, add, remove };
}

// Requirement: ui/factory-choice / Страница без фабрик
/** Где приложение ищет фабрики. Здесь человек добавляет и убирает места поиска. */
export function useSearchPlaces(settings: SearchPlacesSettings): SearchPlacesModel {
  const { list, isConnected, requests } = settings;
  const { searchPlaces, brokenPlacesFile: file } = list;
  const { t } = useTranslation();
  const { path, setPath, lastChange, add, remove } = usePlaceChanges(requests);
  const { openFolder } = requests;
  const { open, dialog } = useFolderDialog({ isConnected, openFolder, onChoose: add });

  /** Без связи и с испорченным файлом места только показываем. */
  const whenChangeable = (act: () => void): ButtonAction =>
    isConnected && !file ? act : undefined;

  return {
    title: t("places.title"),
    places: searchPlaces.map((place) =>
      toPlaceModel(
        place,
        t,
        whenChangeable(() => void remove(place.home)),
      ),
    ),
    brokenFileText: file ? t("places.fileBroken", { file }) : undefined,
    pathField: {
      caption: t("places.path"),
      example: examplePath,
      text: path,
      type: setPath,
      submitText: t("places.add"),
      submit: whenChangeable(() => void add(path)),
    },
    refusalText: lastChange && describeRefusal(lastChange, t),
    pickFolder: { text: t("places.pick"), act: whenChangeable(open) },
    hintText: isConnected ? undefined : t("connection.neededForPlaces"),
    dialog,
  };
}
