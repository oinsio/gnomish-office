import { useId } from "react";
import type { LawRowModel, LawSwitchModel } from "./law-switch-view-model.ts";

function LawRowView({ row, group }: { row: LawRowModel; group: string }) {
  const text = `${group}-${row.id}-text`;
  const commit = `${group}-${row.id}-commit`;
  return (
    <label>
      <input
        type="radio"
        name={group}
        checked={row.isChosen}
        onChange={row.choose}
        aria-labelledby={text}
        aria-describedby={commit}
      />
      <span id={text}>{row.text}</span>
      <span id={commit} className="law-switch-commit">
        {row.commit}
      </span>
    </label>
  );
}

// Requirement: ui/stage-window / Переключатель с клавиатуры и на языке интерфейса
/** Строки одной группы. Стрелки и `Tab` между ними ведёт сам браузер. */
export function LawSwitchView({ lawSwitch }: { lawSwitch: LawSwitchModel }) {
  const group = useId();
  const { label, rows, notes } = lawSwitch;
  return (
    <>
      {rows.length > 0 && (
        <div role="radiogroup" aria-label={label} className="law-switch">
          {rows.map((row) => (
            <LawRowView key={row.id} row={row} group={group} />
          ))}
        </div>
      )}
      {notes.map((note) => (
        <p key={note} className="law-switch-note">
          {note}
        </p>
      ))}
    </>
  );
}
