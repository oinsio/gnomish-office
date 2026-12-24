import { useEffect, useLayoutEffect, useRef } from "react";
import { Key } from "../keyboard.ts";
import type { ChoiceListModel } from "./choice-list-view-model.ts";

/** Куда встаёт фокус при открытии: в поиск, на текущий выбор или на первый вариант. */
const firstStops = ["input", "[aria-selected=true]", "[role=option]"];

type OpenChoicesViewProps = {
  list: ChoiceListModel;
  listId: string;
  onChoose: (id: string) => void;
  /** Вариант, на котором стоял фокус, исчез. */
  onFocusLost: () => void;
};

// Requirement: ui/choice-list / Прокрутка списка
// Requirement: ui/choice-list / Список изменился, пока открыт
/** Открытая часть списка. */
export function OpenChoicesView({ list, listId, onChoose, onFocusLost }: OpenChoicesViewProps) {
  const { caption, search, choices, nothingFoundText } = list;
  const area = useRef<HTMLDivElement>(null);
  const focusedId = useRef<string>(undefined);

  useEffect(() => {
    const first = firstStops
      .map((selector) => area.current?.querySelector<HTMLElement>(selector))
      .find((element) => element);
    first?.focus();
  }, []);

  useLayoutEffect(() => {
    const isStillShown = choices.some(({ id }) => id === focusedId.current);
    if (focusedId.current === undefined || isStillShown) return;
    focusedId.current = undefined;
    onFocusLost();
  });

  return (
    <div className="choice-list-open" ref={area}>
      {search && (
        <input
          type="text"
          aria-label={search.caption}
          placeholder={search.caption}
          value={search.text}
          onChange={(event) => search.type(event.target.value)}
        />
      )}
      <div role="listbox" id={listId} aria-label={caption} className="choice-list-options">
        {choices.map(({ id, text, isChosen }) => (
          <div
            key={id}
            role="option"
            aria-selected={isChosen}
            tabIndex={-1}
            onClick={() => onChoose(id)}
            onKeyDown={(event) => {
              if (event.key !== Key.enter) return;
              // Фокус вернётся на строку списка, и без этого та же клавиша открыла бы список снова.
              event.preventDefault();
              onChoose(id);
            }}
            onFocus={() => {
              focusedId.current = id;
            }}
            onBlur={() => {
              // Когда вариант исчезает, браузер снимает фокус без следующего получателя.
              if (area.current?.contains(document.activeElement)) focusedId.current = undefined;
            }}
          >
            {text}
          </div>
        ))}
      </div>
      {nothingFoundText && <p role="status">{nothingFoundText}</p>}
    </div>
  );
}
