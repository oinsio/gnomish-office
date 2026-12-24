import { defaultInstanceName, type Factory, factoryKey } from "../../observation/contract.ts";
import { compareNames } from "../../shared/alphabet.ts";
import type { Choice } from "../choice-list/choice-list-view-model.ts";

/** Имя фабрики для человека. Обычное имя экземпляра ничего не добавляет, поэтому его не пишем. */
export function describeFactory({ project, instanceName }: Factory): string {
  return instanceName === defaultInstanceName ? project : `${project} · ${instanceName}`;
}

// Requirement: ui/factory-choice / Список фабрик
/** Варианты списка по алфавиту. Путь к папке фабрик есть только там, где без него фабрики не различить. */
export function toFactoryChoices(factories: readonly Factory[]): Choice[] {
  const names = factories.map(describeFactory);
  const isRepeated = (name: string) => names.indexOf(name) !== names.lastIndexOf(name);
  return [...factories]
    .sort(
      (first, second) =>
        compareNames(first.project, second.project) ||
        compareNames(first.instanceName, second.instanceName) ||
        compareNames(first.home, second.home),
    )
    .map((factory) => {
      const name = describeFactory(factory);
      const text = isRepeated(name) ? `${name} · ${factory.home}` : name;
      return { id: factoryKey(factory), text, searchTexts: [text] };
    });
}
