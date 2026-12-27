import type { TFunction } from "i18next";
import { useTranslation } from "react-i18next";
import { findModelSet, modelSets } from "../../scene/model-sets.ts";
import { type ChoiceListModel, useChoiceList } from "../choice-list/choice-list-view-model.ts";
import { PlaceState, useDevicePlace } from "../device-place.ts";
import { translateSetText } from "../interface-texts.ts";
import { accentColorNames, DaytimeChoice, ThemeChoice } from "../preferences/preferences.ts";
import { type CoatOrderModel, useCoatOrder } from "./coat-order-view-model.ts";
import type { LookChoice } from "./look-choice.ts";

export type LookSettingsModel = {
  title: string;
  modelSet: ChoiceListModel;
  /** Очередь окрасов котят. Её нет, если у набора один окрас. */
  coatOrder: CoatOrderModel | undefined;
  lists: ChoiceListModel[];
  location: {
    caption: string;
    isUsed: boolean;
    toggle: () => void;
    /** Удалось ли узнать место. Пока браузер не ответил, говорить не о чем. */
    outcomeText: string | undefined;
  };
};

type Variants<Id extends string> = {
  caption: string;
  ids: readonly Id[];
  nameOf: (id: Id) => string;
  chosenId: Id;
  onChoose: (id: Id) => void;
};

/** Список, в котором всегда что-то выбрано. */
function useLookList<Id extends string>(variants: Variants<Id>): ChoiceListModel {
  const { caption, ids, nameOf, chosenId, onChoose } = variants;
  return useChoiceList({
    caption,
    placeholder: nameOf(chosenId),
    choices: ids.map((id) => ({ id, text: nameOf(id), searchTexts: [nameOf(id)] })),
    chosenId,
    onChoose: (chosen) => {
      const id = ids.find((known) => known === chosen);
      if (id !== undefined) onChoose(id);
    },
  });
}

// Requirement: ui/look-settings / Сообщение о месте
function describePlace(state: PlaceState, t: TFunction): string | undefined {
  switch (state) {
    case PlaceState.known:
      return t("look.location.known");
    case PlaceState.unknown:
      return t("look.location.unknown");
    case PlaceState.unused:
    case PlaceState.asking:
      return undefined;
  }
}

// Requirement: ui/look-settings / Раздел «Оформление»
export function useLookSettings(lookChoice: LookChoice): LookSettingsModel {
  const { look, choose } = lookChoice;
  const { t, i18n } = useTranslation();
  const { state } = useDevicePlace(look["use-location"]);
  const modelSet = useLookList({
    caption: t("look.modelSet"),
    ids: modelSets.map(({ code }) => code),
    nameOf: (code) => translateSetText(i18n, code, "name"),
    chosenId: look["model-set"],
    onChoose: (code) => choose("model-set", code),
  });
  const coatOrder = useCoatOrder(lookChoice, findModelSet(look["model-set"]));
  const theme = useLookList({
    caption: t("look.theme.caption"),
    ids: Object.values(ThemeChoice),
    nameOf: (id) => t(`look.theme.${id}`),
    chosenId: look.theme,
    onChoose: (id) => choose("theme", id),
  });
  const accentColor = useLookList({
    caption: t("look.accentColor.caption"),
    ids: accentColorNames,
    nameOf: (id) => t(`look.accentColor.${id}`),
    chosenId: look["accent-color"],
    onChoose: (id) => choose("accent-color", id),
  });
  const daytime = useLookList({
    caption: t("look.daytime.caption"),
    ids: Object.values(DaytimeChoice),
    nameOf: (id) => t(`look.daytime.${id}`),
    chosenId: look.daytime,
    onChoose: (id) => choose("daytime", id),
  });
  return {
    title: t("look.title"),
    modelSet,
    coatOrder,
    lists: [theme, accentColor, daytime],
    location: {
      caption: t("look.useLocation"),
      isUsed: look["use-location"],
      toggle: () => choose("use-location", !look["use-location"]),
      outcomeText: describePlace(state, t),
    },
  };
}
