import { useEffect, useId, useLayoutEffect, useRef } from "react";
import { Key } from "../keyboard.ts";
import type { ChoiceListModel } from "./choice-list-view-model.ts";

/**
 * Куда встаёт фокус при открытии: в поиск или на текущий выбор. Если нет ни того, ни другого, он
 * остаётся на строке списка, и стрелка вниз ведёт на первый вариант.
 */
const firstStops = ["input", "[aria-selected=true]"];

type OpenChoicesViewProps = {
  list: ChoiceListModel;
  listId: string;
  onChoose: (id: string) => void;
  /** Вариант, на котором стоял фокус, исчез. */
  onFocusLost: () => void;
};

type OptionViewProps = {
  choice: ChoiceListModel["choices"][number];
  onChoose: () => void;
  onFocus: () => void;
  onBlur: () => void;
};

/** Один вариант. Программа чтения с экрана называет его по имени, а сведения читает следом. */
function OptionView({ choice, onChoose, onFocus, onBlur }: OptionViewProps) {
  const { text, details, isChosen } = choice;
  const nameId = useId();
  const detailsId = useId();
  return (
    <div
      role="option"
      aria-selected={isChosen}
      aria-labelledby={nameId}
      aria-describedby={details.length > 0 ? detailsId : undefined}
      tabIndex={-1}
      onClick={onChoose}
      onKeyDown={(event) => {
        if (event.key !== Key.enter) return;
        // Фокус вернётся на строку списка, и без этого та же клавиша открыла бы список снова.
        event.preventDefault();
        onChoose();
      }}
      onFocus={onFocus}
      onBlur={onBlur}
    >
      <span id={nameId} className="choice-name">
        {text}
      </span>
      {details.length > 0 && (
        <span id={detailsId} className="choice-details">
          {details.map((detail) => (
            <span key={detail}>{detail}</span>
          ))}
        </span>
      )}
    </div>
  );
}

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
        {choices.map((choice) => (
          <OptionView
            key={choice.id}
            choice={choice}
            onChoose={() => onChoose(choice.id)}
            onFocus={() => {
              focusedId.current = choice.id;
            }}
            onBlur={() => {
              // Когда вариант исчезает, браузер снимает фокус без следующего получателя.
              if (area.current?.contains(document.activeElement)) focusedId.current = undefined;
            }}
          />
        ))}
      </div>
      {nothingFoundText && <p role="status">{nothingFoundText}</p>}
    </div>
  );
}
