import { useTranslation } from "react-i18next";
import type { Factory, FactoryList } from "../../observation/contract.ts";
import { ChoiceList } from "../choice-list/choice-list.tsx";
import "./factory-choice.css";
import { describeFactory, factoryKey, toFactoryChoices } from "./factory-options.ts";
import type { Opening } from "./selected-factory.ts";

type FactoryChoiceProps = {
  list: FactoryList;
  opening: Opening;
  onChoose: (factory: Factory) => void;
};

function OpenedFactory({ opening }: { opening: Opening }) {
  const { t } = useTranslation();
  switch (opening.state) {
    case "open":
      return (
        <>
          <h1>{describeFactory(opening.factory)}</h1>
          <p>{t("factory.workshopNotBuilt")}</p>
        </>
      );
    case "missing":
      return (
        <p role="status">{t("factory.missing", { name: describeFactory(opening.factory) })}</p>
      );
    case "none":
      return null;
  }
}

// Requirement: ui/factory-choice / Незапускавшийся проект на странице
// Requirement: ui/factory-choice / Выбор фабрики
/** Список найденных фабрик и та из них, цех которой открыт. */
export function FactoryChoice({ list, opening, onChoose }: FactoryChoiceProps) {
  const { t } = useTranslation();
  const { factories, neverStartedProjects } = list;
  return (
    <section className="factory-choice">
      {factories.length > 0 ? (
        <ChoiceList
          caption={t("factory.caption")}
          placeholder={t("factory.choose")}
          choices={toFactoryChoices(factories)}
          chosenId={opening.state === "open" ? factoryKey(opening.factory) : undefined}
          onChoose={(id) => {
            const chosen = factories.find((factory) => factoryKey(factory) === id);
            if (chosen) onChoose(chosen);
          }}
        />
      ) : (
        <>
          <h1>{t("factory.noneFound")}</h1>
          <p>{t("factory.noneFoundHint")}</p>
        </>
      )}
      <OpenedFactory opening={opening} />
      {neverStartedProjects.map(({ home, project }) => (
        <p key={`${home}/${project}`} className="quiet">
          {t("factory.neverStarted", { project })}
        </p>
      ))}
    </section>
  );
}
