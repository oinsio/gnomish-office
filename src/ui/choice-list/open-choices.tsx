import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import type { Choice } from "./choice-list.tsx";
import { toSearchText } from "./search-text.ts";

const searchThreshold = 10;

type OpenChoicesProps = {
  listId: string;
  caption: string;
  choices: readonly Choice[];
  chosenId: string | undefined;
  onChoose: (id: string) => void;
  /** Вариант, на котором стоял фокус, исчез. */
  onFocusLost: () => void;
};

// Requirement: ui/choice-list / Поиск в списке
// Requirement: ui/choice-list / Прокрутка списка
// Requirement: ui/choice-list / Список изменился, пока открыт
/** Открытая часть списка. Введённый в поиск текст живёт, пока она открыта. */
export function OpenChoices(props: OpenChoicesProps) {
  const { listId, caption, choices, chosenId, onChoose, onFocusLost } = props;
  const { t } = useTranslation();
  const [query, setQuery] = useState("");
  const area = useRef<HTMLDivElement>(null);
  const focusedId = useRef<string>(undefined);

  const wanted = toSearchText(query);
  const found = choices.filter(({ searchTexts }) =>
    searchTexts.some((text) => toSearchText(text).includes(wanted)),
  );

  useEffect(() => {
    const first = ["input", "[aria-selected=true]", "[role=option]"]
      .map((selector) => area.current?.querySelector<HTMLElement>(selector))
      .find((element) => element);
    first?.focus();
  }, []);

  useLayoutEffect(() => {
    if (focusedId.current === undefined || found.some(({ id }) => id === focusedId.current)) return;
    focusedId.current = undefined;
    onFocusLost();
  });

  return (
    <div className="choice-list-open" ref={area}>
      {choices.length >= searchThreshold && (
        <input
          type="text"
          aria-label={t("list.search")}
          placeholder={t("list.search")}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
      )}
      <div role="listbox" id={listId} aria-label={caption} className="choice-list-options">
        {found.map(({ id, text }) => (
          <div
            key={id}
            role="option"
            aria-selected={id === chosenId}
            tabIndex={-1}
            onClick={() => onChoose(id)}
            onKeyDown={(event) => {
              if (event.key !== "Enter") return;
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
      {found.length === 0 && <p role="status">{t("list.nothingFound")}</p>}
    </div>
  );
}
