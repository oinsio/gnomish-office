import { useTranslation } from "react-i18next";
import { type Factory, type FactoryList, factoryKey } from "../../observation/contract.ts";
import { type ChoiceListModel, useChoiceList } from "../choice-list/choice-list-view-model.ts";
import { describeFactory, nameFactories } from "../factory-names.ts";
import { type Opening, OpeningState } from "./selected-factory.ts";

type FactoryChoiceSettings = {
  list: FactoryList;
  opening: Opening;
  onChoose: (factory: Factory) => void;
  /** Что рассказать о фабрике рядом с её названием в списке. */
  describe: (factory: Factory) => string[];
};

export type FactoryChoiceModel = {
  /** Выбирать не из чего, если фабрик нет. */
  factories: ChoiceListModel | undefined;
  /** Главное на странице: открытая фабрика или слова о том, что фабрик нет. */
  headline: { title: string; text: string | undefined } | undefined;
  missingText: string | undefined;
  neverStarted: { id: string; text: string }[];
};

/** Заголовок открытой фабрики и сообщение о пропавшей. */
function useOpeningTexts(opening: Opening): Pick<FactoryChoiceModel, "headline" | "missingText"> {
  const { t } = useTranslation();
  switch (opening.state) {
    case OpeningState.open: {
      const headline = { title: describeFactory(opening.factory), text: undefined };
      return { headline, missingText: undefined };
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
  const { list, opening, onChoose, describe } = settings;
  const { factories, neverStartedProjects } = list;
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

  return {
    factories: hasFactories ? choiceList : undefined,
    headline: hasFactories ? headline : noneFound,
    missingText,
    neverStarted: neverStartedProjects.map(({ home, project }) => ({
      id: `${home}/${project}`,
      text: t("factory.neverStarted", { project }),
    })),
  };
}
