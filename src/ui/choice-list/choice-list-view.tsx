import {
  type FocusEvent,
  type KeyboardEvent,
  type RefObject,
  useEffect,
  useId,
  useRef,
} from "react";
import { Key } from "../keyboard.ts";
import type { ChoiceListModel } from "./choice-list-view-model.ts";
import "./choice-list-view.css";
import { OpenChoicesView } from "./open-choices-view.tsx";

const press = "pointerdown" satisfies keyof DocumentEventMap;

const focusStops = "input, [role=option]";

/** На сколько остановок сдвигает фокус каждая стрелка. */
const focusSteps: Record<string, number> = { [Key.arrowDown]: 1, [Key.arrowUp]: -1 };

/** Переводит фокус на соседнее поле поиска или вариант. На краях фокус остаётся на месте. */
function moveFocus(area: HTMLElement, step: number) {
  const stops = [...area.querySelectorAll<HTMLElement>(focusStops)];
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
    document.addEventListener(press, onPress);
    return () => document.removeEventListener(press, onPress);
  }, [area, isOpen, close]);
}

// Requirement: ui/choice-list / Список с клавиатуры
export function ChoiceListView({ list }: { list: ChoiceListModel }) {
  const { caption, current, isOpen, toggle, close, choose } = list;
  const area = useRef<HTMLDivElement>(null);
  const row = useRef<HTMLButtonElement>(null);
  const listId = useId();
  useClosingOutside(area, isOpen, close);

  const focusRow = () => row.current?.focus();
  const closeByKey = () => {
    close();
    focusRow();
  };
  const onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (!isOpen) return;
    const step = focusSteps[event.key];
    if (event.key === Key.escape) closeByKey();
    else if (step !== undefined) moveFocus(event.currentTarget, step);
    else return;
    // Клавишу обработал список. Страница по этому знаку не закрывается вместе с ним.
    event.preventDefault();
  };
  const onBlur = ({ relatedTarget }: FocusEvent) => {
    const isFocusElsewhere = relatedTarget && !area.current?.contains(relatedTarget);
    if (isOpen && isFocusElsewhere) close();
  };

  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: клавиши приходят от строки, поля и вариантов внутри
    <div className="choice-list" ref={area} onKeyDown={onKeyDown} onBlur={onBlur}>
      <button
        type="button"
        ref={row}
        className="choice-list-row"
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-controls={isOpen ? listId : undefined}
        aria-label={`${caption}: ${current}`}
        disabled={!toggle}
        onClick={toggle}
      >
        <span className="choice-list-caption">{caption}</span>
        <span className="choice-list-current">{current}</span>
        <span aria-hidden="true">▾</span>
      </button>
      {isOpen && (
        <OpenChoicesView
          list={list}
          listId={listId}
          onChoose={(id) => {
            focusRow();
            choose(id);
          }}
          onFocusLost={focusRow}
        />
      )}
    </div>
  );
}
