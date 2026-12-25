import { useTranslation } from "react-i18next";
import {
  type Factory,
  type FactoryList,
  factoryKey,
  HiddenKind,
} from "../../observation/contract.ts";
import { type ChoiceListModel, useChoiceList } from "../choice-list/choice-list-view-model.ts";
import { describeFactory, nameFactories } from "../factory-names.ts";
import { type Opening, OpeningState } from "./selected-factory.ts";

type FactoryChoiceSettings = {
  list: FactoryList;
  opening: Opening;
  onChoose: (factory: Factory) => void;
  openSettings: () => void;
  /** Что рассказать о фабрике рядом с её названием в списке. */
  describe: (factory: Factory) => string[];
};

export type FactoryChoiceModel = {
  /** Выбирать не из чего, если фабрик нет. */
  factories: ChoiceListModel | undefined;
  /** Главное на странице: открытая фабрика или слова о том, что фабрик нет. */
  headline: { title: string; text: string | undefined } | undefined;
  missingText: string | undefined;
  /** Подсказка, что фабрики есть, но все скрыты. */
  hiddenHint: { text: string; settingsText: string; openSettings: () => void } | undefined;
  neverStarted: { id: string; text: string }[];
};

/** Заголовок открытой фабрики и сообщение о скрытой или пропавшей. */
function useOpeningTexts(opening: Opening): Pick<FactoryChoiceModel, "headline" | "missingText"> {
  const { t } = useTranslation();
  switch (opening.state) {
    case OpeningState.open: {
      const headline = { title: describeFactory(opening.factory), text: undefined };
      return { headline, missingText: undefined };
    }
    case OpeningState.hidden: {
      const name = describeFactory(opening.factory);
      return { headline: undefined, missingText: t("factory.hidden", { name }) };
    }
    case OpeningState.missing: {
      const name = describeFactory(opening.factory);
      return { headline: undefined, missingText: t("factory.missing", { name }) };
    }
    case OpeningState.none:
      return { headline: undefined, missingText: undefined };
  }
}

// Requirement: ui/factory-choice / Незапускавшийся проект на странице
// Requirement: ui/factory-choice / Выбор фабрики
/** Список найденных фабрик и та из них, которая открыта. */
export function useFactoryChoice(settings: FactoryChoiceSettings): FactoryChoiceModel {
  const { list, opening, onChoose, openSettings, describe } = settings;
  const { factories, neverStartedProjects, hidden } = list;
  const { t } = useTranslation();
  const { headline, missingText } = useOpeningTexts(opening);
  const choiceList = useChoiceList({
    caption: t("factory.caption"),
    placeholder: t("factory.choose"),
    choices: nameFactories(factories).map(({ id, name, factory }) => ({
      id,
      text: name,
      searchTexts: [name],
      details: describe(factory),
    })),
    chosenId: opening.state === OpeningState.open ? factoryKey(opening.factory) : undefined,
    onChoose: (id) => {
      const chosen = factories.find((factory) => factoryKey(factory) === id);
      if (chosen) onChoose(chosen);
    },
  });
  const noneFound = { title: t("factory.noneFound"), text: t("factory.noneFoundHint") };
  const hasFactories = factories.length > 0;
  const hiddenCount = hidden.filter(({ kind }) => kind === HiddenKind.factory).length;
  const hiddenHint = {
    text: t("factory.hiddenCount", { number: hiddenCount }),
    settingsText: t("awaiting.openSettings"),
    openSettings,
  };

  return {
    factories: hasFactories ? choiceList : undefined,
    headline: hasFactories ? headline : noneFound,
    missingText,
    hiddenHint: !hasFactories && hiddenCount > 0 ? hiddenHint : undefined,
    neverStarted: neverStartedProjects.map(({ home, project }) => ({
      id: `${home}/${project}`,
      text: t("factory.neverStarted", { project }),
    })),
  };
}
