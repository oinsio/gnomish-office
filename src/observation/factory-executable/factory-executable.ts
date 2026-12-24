import { join } from "node:path";
import { type Factory, factoryKey } from "../contract.ts";
import { expandTypedPath } from "../folder-reading/full-path.ts";

/** Где Gnomish Factory обычно лежит внутри клона. */
const usualPath = ".gnomish/factory/gnomish";

/** Что человек выбрал для одной фабрики. Чего он не выбирал, того здесь нет. */
export type ExecutableChoice = {
  factory: Factory;
  clone?: string | undefined;
  path?: string | undefined;
};

type Choices = readonly ExecutableChoice[];

const isAbout =
  (factory: Factory) =>
  (choice: ExecutableChoice): boolean =>
    factoryKey(choice.factory) === factoryKey(factory);

// Requirement: observation/factory-executable / Клон по умолчанию
/** Клон фабрики. Клон, которого у проекта больше нет, выбранным не считается. */
export function pickClone(clones: readonly string[], chosen: string | undefined): string | null {
  if (chosen !== undefined && clones.includes(chosen)) return chosen;
  const [only, ...others] = clones;
  return only !== undefined && others.length === 0 ? only : null;
}

// Requirement: observation/factory-executable / Путь к исполняемому файлу
/** Полный путь к исполняемому файлу. Путь от клона без клона ни на что не указывает. */
export function findExecutable(
  { clone, path }: { clone: string | null; path: string },
  homeFolder: string,
): string | undefined {
  return expandTypedPath(path, homeFolder) ?? (clone === null ? undefined : join(clone, path));
}

/** Что действует для фабрики: выбор человека, а где его нет, обычный путь. */
export function choiceOf(choices: Choices, factory: Factory) {
  const { clone, path = usualPath } = choices.find(isAbout(factory)) ?? {};
  return { clone, path };
}

function change(
  choices: Choices,
  factory: Factory,
  changed: Omit<ExecutableChoice, "factory">,
): Choices {
  const isSame = isAbout(factory);
  if (!choices.some(isSame)) return [...choices, { factory, ...changed }];
  return choices.map((choice) => (isSame(choice) ? { ...choice, ...changed } : choice));
}

export const chooseClone = (choices: Choices, factory: Factory, clone: string): Choices =>
  change(choices, factory, { clone });

/** Пустой путь убирает выбор человека, и снова действует обычный. */
export const choosePath = (choices: Choices, factory: Factory, typed: string): Choices =>
  change(choices, factory, { path: typed.trim() || undefined });
