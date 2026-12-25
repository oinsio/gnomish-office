import { useState } from "react";
import { useTranslation } from "react-i18next";
import { toSearchText } from "./search-text.ts";

const searchThreshold = 10;

export type Choice = {
  id: string;
  /** Что написано в строке варианта. */
  text: string;
  /** Сведения рядом с названием варианта. Поиск их не смотрит. */
  details?: readonly string[];
  /** Слова, по которым вариант находит поиск. */
  searchTexts: readonly string[];
};

type ChoiceListSettings = {
  caption: string;
  /** Приглашение выбрать, пока выбора нет. */
  placeholder: string;
  choices: readonly Choice[];
  chosenId: string | undefined;
  onChoose: (id: string) => void;
  /** Можно ли сейчас выбирать. Если нельзя, список показывает только текущий выбор. */
  isChangeable?: boolean;
};

export type ChoiceListModel = {
  caption: string;
  /** Текущий выбор или приглашение выбрать. */
  current: string;
  isOpen: boolean;
  /** Поля поиска нет, когда вариантов мало. */
  search: { caption: string; text: string; type: (text: string) => void } | undefined;
  choices: { id: string; text: string; details: readonly string[]; isChosen: boolean }[];
  nothingFoundText: string | undefined;
  /** Действия нет, если сейчас выбирать нельзя. */
  toggle: (() => void) | undefined;
  close: () => void;
  choose: (id: string) => void;
};

function findChoices(choices: readonly Choice[], query: string): Choice[] {
  const wanted = toSearchText(query);
  return choices.filter(({ searchTexts }) =>
    searchTexts.some((text) => toSearchText(text).includes(wanted)),
  );
}

// Requirement: ui/choice-list / Открытие и закрытие списка
// Requirement: ui/choice-list / Поиск в списке
/** Выпадающий список. Что именно выбирают, фабрику или язык, он не знает. */
export function useChoiceList(settings: ChoiceListSettings): ChoiceListModel {
  const { caption, placeholder, choices, chosenId, onChoose, isChangeable = true } = settings;
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState("");
  const found = findChoices(choices, query);

  const close = () => {
    setIsOpen(false);
    setQuery("");
  };
  const toggle = () => {
    if (isOpen) close();
    else setIsOpen(true);
  };
  const choose = (id: string) => {
    close();
    onChoose(id);
  };
  // Список, который закрылся сам, снова открывает только человек.
  if (isOpen && !isChangeable) close();

  return {
    caption,
    current: choices.find(({ id }) => id === chosenId)?.text ?? placeholder,
    isOpen,
    search:
      choices.length >= searchThreshold
        ? { caption: t("list.search"), text: query, type: setQuery }
        : undefined,
    choices: found.map(({ id, text, details = [] }) => ({
      id,
      text,
      details,
      isChosen: id === chosenId,
    })),
    nothingFoundText: found.length === 0 ? t("list.nothingFound") : undefined,
    toggle: isChangeable ? toggle : undefined,
    close,
    choose,
  };
}
