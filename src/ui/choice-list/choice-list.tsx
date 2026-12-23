import { type KeyboardEvent, type RefObject, useEffect, useId, useRef, useState } from "react";
import "./choice-list.css";
import { OpenChoices } from "./open-choices.tsx";

export type Choice = {
  id: string;
  /** Что написано в строке варианта. */
  text: string;
  /** Слова, по которым вариант находит поиск. */
  searchTexts: readonly string[];
};

type ChoiceListProps = {
  caption: string;
  /** Приглашение выбрать, пока выбора нет. */
  placeholder: string;
  choices: readonly Choice[];
  chosenId: string | undefined;
  onChoose: (id: string) => void;
};

/** Переводит фокус на соседнее поле поиска или вариант. На краях фокус остаётся на месте. */
function moveFocus(list: HTMLElement, step: 1 | -1) {
  const stops = [...list.querySelectorAll<HTMLElement>("input, [role=option]")];
  stops[stops.indexOf(document.activeElement as HTMLElement) + step]?.focus();
}

function useClosingOutside(
  area: RefObject<HTMLElement | null>,
  isOpen: boolean,
  close: () => void,
) {
  useEffect(() => {
    if (!isOpen) return;
    const onPress = (event: PointerEvent) => {
      if (!area.current?.contains(event.target as Node)) close();
    };
    document.addEventListener("pointerdown", onPress);
    return () => document.removeEventListener("pointerdown", onPress);
  }, [area, isOpen, close]);
}

// Requirement: ui/choice-list / Открытие и закрытие списка
// Requirement: ui/choice-list / Список с клавиатуры
/** Выпадающий список. Что именно выбирают, фабрику или язык, он не знает. */
export function ChoiceList({ caption, placeholder, choices, chosenId, onChoose }: ChoiceListProps) {
  const [isOpen, setIsOpen] = useState(false);
  const area = useRef<HTMLDivElement>(null);
  const row = useRef<HTMLButtonElement>(null);
  const listId = useId();
  const close = useRef(() => setIsOpen(false)).current;
  useClosingOutside(area, isOpen, close);

  const closeAndFocusRow = () => {
    close();
    row.current?.focus();
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (!isOpen) return;
    if (event.key === "Escape") closeAndFocusRow();
    else if (event.key === "ArrowDown") moveFocus(event.currentTarget as HTMLElement, 1);
    else if (event.key === "ArrowUp") moveFocus(event.currentTarget as HTMLElement, -1);
    else return;
    // Клавишу обработал список. Страница по этому знаку не закрывается вместе с ним.
    event.preventDefault();
  };

  const current = choices.find(({ id }) => id === chosenId)?.text ?? placeholder;
  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: клавиши приходят от строки, поля и вариантов внутри
    <div
      className="choice-list"
      ref={area}
      onKeyDown={onKeyDown}
      onBlur={({ relatedTarget }) => {
        if (relatedTarget && !area.current?.contains(relatedTarget)) close();
      }}
    >
      <button
        type="button"
        ref={row}
        className="choice-list-row"
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-controls={isOpen ? listId : undefined}
        aria-label={`${caption}: ${current}`}
        onClick={() => setIsOpen(!isOpen)}
      >
        <span className="choice-list-caption">{caption}</span>
        <span className="choice-list-current">{current}</span>
        <span aria-hidden="true">▾</span>
      </button>
      {isOpen && (
        <OpenChoices
          listId={listId}
          caption={caption}
          choices={choices}
          chosenId={chosenId}
          onChoose={(id) => {
            closeAndFocusRow();
            onChoose(id);
          }}
          onFocusLost={() => row.current?.focus()}
        />
      )}
    </div>
  );
}
