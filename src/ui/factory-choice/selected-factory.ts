import { createStore } from "zustand/vanilla";
import { type Factory, factorySchema } from "../../observation/contract.ts";
import { readStoredChoice, storeChoice } from "../stored-choice/stored-choice.ts";
import { factoryKey } from "./factory-options.ts";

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
  return createStore<SelectedFactoryState>((set, get) => ({
    selected: readStoredChoice(storedName, factorySchema),
    choose: (factory) => {
      set({ selected: factory });
      storeChoice(storedName, factory);
    },
    acceptFound: (factories) => {
      if (!get().selected && factories.length === 1) set({ selected: factories[0] });
    },
  }));
}

/** Что показывает страница: открытую фабрику, сообщение о пропавшей или просьбу выбрать. */
export type Opening =
  { state: "open"; factory: Factory } | { state: "missing"; factory: Factory } | { state: "none" };

// Requirement: ui/factory-choice / Выбранная фабрика исчезла
export function findOpening(selected: Factory | undefined, found: readonly Factory[]): Opening {
  if (!selected) return { state: "none" };
  const isFound = found.some((factory) => factoryKey(factory) === factoryKey(selected));
  return { state: isFound ? "open" : "missing", factory: selected };
}
