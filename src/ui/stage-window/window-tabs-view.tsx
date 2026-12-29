import { type KeyboardEvent, useRef } from "react";
import { Key } from "../keyboard.ts";
import type { StageWindowModel } from "./stage-window-view-model.ts";

type TabsProps = { tabs: StageWindowModel["tabs"]; idOf: (tab: string) => string };

// Requirement: ui/stage-window / Вкладки с клавиатуры и на языке интерфейса
/** Список вкладок. Стрелки переводят выбор и сразу показывают вкладку, а Tab ведёт к содержимому. */
export function WindowTabsView({ tabs, idOf }: TabsProps) {
  const list = useRef<HTMLDivElement>(null);

  function move(event: KeyboardEvent) {
    const next =
      event.key === Key.arrowRight ? tabs.next : event.key === Key.arrowLeft ? tabs.previous : null;
    if (!next) return;
    event.preventDefault();
    next.choose();
    list.current?.querySelector<HTMLElement>(`#${CSS.escape(idOf(next.id))}`)?.focus();
  }

  return (
    <div ref={list} role="tablist" aria-label={tabs.label} className="window-tabs">
      {tabs.list.map(({ id, text, isChosen, choose }) => (
        <button
          key={id}
          id={idOf(id)}
          type="button"
          role="tab"
          aria-selected={isChosen}
          tabIndex={isChosen ? 0 : -1}
          onClick={choose}
          onKeyDown={move}
        >
          {text}
        </button>
      ))}
    </div>
  );
}
