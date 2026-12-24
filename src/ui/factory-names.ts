import { defaultInstanceName, type Factory, factoryKey } from "../observation/contract.ts";
import { compareNames } from "../shared/alphabet.ts";

/** Имя фабрики для человека. Обычное имя экземпляра ничего не добавляет, поэтому его не пишем. */
export function describeFactory({ project, instanceName }: Factory): string {
  return instanceName === defaultInstanceName ? project : `${project} · ${instanceName}`;
}

/** Фабрика и название, по которому человек отличит её от остальных. */
export type NamedFactory = { id: string; name: string; factory: Factory };

// Requirement: ui/factory-choice / Список фабрик
/** Фабрики по алфавиту. Путь к папке фабрик есть только там, где без него фабрики не различить. */
export function nameFactories(factories: readonly Factory[]): NamedFactory[] {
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
      const short = describeFactory(factory);
      const name = isRepeated(short) ? `${short} · ${factory.home}` : short;
      return { id: factoryKey(factory), name, factory };
    });
}
