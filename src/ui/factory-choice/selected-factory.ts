import { createStore } from "zustand/vanilla";
import {
  type Factory,
  factorySchema,
  type HiddenRecord,
  hidesFactory,
  isSameFactory,
} from "../../observation/contract.ts";
import { readStoredChoice, storeChoice } from "../stored-choice/stored-choice.ts";

const storedName = "selected-factory";

export type SelectedFactoryState = {
  selected: Factory | undefined;
  /** Человек выбрал фабрику. Этот выбор запоминается. */
  choose: (factory: Factory) => void;
  /** Пришёл новый список. Если выбирать не из чего, единственная фабрика открывается сама. */
  acceptFound: (factories: readonly Factory[]) => void;
};

// Requirement: ui/factory-choice / Какая фабрика открыта сначала
export function createSelectedFactory() {
  return createStore<SelectedFactoryState>((set, get) => {
    function choose(factory: Factory) {
      set({ selected: factory });
      storeChoice(storedName, factory);
    }

    function acceptFound(factories: readonly Factory[]) {
      if (!get().selected && factories.length === 1) set({ selected: factories[0] });
    }

    return { selected: readStoredChoice(storedName, factorySchema), choose, acceptFound };
  });
}

/** Что показывает страница: открытую фабрику, сообщение о скрытой или пропавшей или просьбу выбрать. */
export const OpeningState = {
  open: "open",
  hidden: "hidden",
  missing: "missing",
  none: "none",
} as const;

export type Opening =
  | { state: typeof OpeningState.open; factory: Factory }
  | { state: typeof OpeningState.hidden; factory: Factory }
  | { state: typeof OpeningState.missing; factory: Factory }
  | { state: typeof OpeningState.none };

// Requirement: ui/factory-choice / Выбранная фабрика исчезла
export function findOpening(
  selected: Factory | undefined,
  found: readonly Factory[],
  hidden: readonly HiddenRecord[],
): Opening {
  if (!selected) return { state: OpeningState.none };
  if (found.some((factory) => isSameFactory(factory, selected))) {
    return { state: OpeningState.open, factory: selected };
  }
  const isHidden = hidden.some((record) => hidesFactory(record, selected));
  return { state: isHidden ? OpeningState.hidden : OpeningState.missing, factory: selected };
}
