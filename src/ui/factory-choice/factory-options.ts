import type { Factory } from "../../observation/contract.ts";
import type { Choice } from "../choice-list/choice-list.tsx";

const defaultInstanceName = "default";

export const factoryKey = ({ home, project, instanceName }: Factory) =>
  JSON.stringify([home, project, instanceName]);

/** Имя фабрики для человека. Обычное имя экземпляра ничего не добавляет, поэтому его не пишем. */
export function describeFactory({ project, instanceName }: Factory): string {
  return instanceName === defaultInstanceName ? project : `${project} · ${instanceName}`;
}

// Requirement: ui/factory-choice / Список фабрик
/** Варианты списка по алфавиту. Путь к папке фабрик есть только там, где без него фабрики не различить. */
export function toFactoryChoices(factories: readonly Factory[]): Choice[] {
  const { compare } = new Intl.Collator("en");
  const names = factories.map(describeFactory);
  const isRepeated = (name: string) => names.indexOf(name) !== names.lastIndexOf(name);
  return [...factories]
    .sort(
      (first, second) =>
        compare(first.project, second.project) ||
        compare(first.instanceName, second.instanceName) ||
        compare(first.home, second.home),
    )
    .map((factory) => {
      const name = describeFactory(factory);
      const text = isRepeated(name) ? `${name} · ${factory.home}` : name;
      return { id: factoryKey(factory), text, searchTexts: [text] };
    });
}
