import { useEffect, useId, useRef } from "react";
import type { CoatOrderModel } from "./coat-order-view-model.ts";
import "./coat-order-view.css";

/** После нажатия кнопка может пропасть или погаснуть. Тогда фокус переходит на всю очередь. */
function useKeptFocus() {
  const area = useRef<HTMLFieldSetElement>(null);
  const pressed = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const button = pressed.current;
    pressed.current = null;
    if (button && (button.disabled || !button.isConnected)) area.current?.focus();
  });
  return { area, pressed };
}

// Requirement: ui/look-settings / Очередь окрасов с клавиатуры
export function CoatOrderView({ order }: { order: CoatOrderModel }) {
  const { title, hint, emptyText, coats, additionsTitle, additions } = order;
  const { area, pressed } = useKeptFocus();
  const hintId = useId();

  const drawButton = ({ text, label, act }: CoatOrderModel["additions"][number]) => (
    <button
      key={label}
      type="button"
      aria-label={label}
      disabled={!act}
      onClick={(event) => {
        pressed.current = event.currentTarget;
        act?.();
      }}
    >
      {text}
    </button>
  );
  return (
    <fieldset ref={area} className="coat-order" aria-describedby={hintId} tabIndex={-1}>
      <legend>{title}</legend>
      <p id={hintId} className="quiet">
        {hint}
      </p>
      {emptyText && <p>{emptyText}</p>}
      <ol>
        {coats.map(({ code, name, buttons }) => (
          <li key={code}>
            <span className="coat-name">{name}</span>
            {buttons.map(drawButton)}
          </li>
        ))}
      </ol>
      {additionsTitle && <p>{additionsTitle}</p>}
      <div className="coat-additions">{additions.map(drawButton)}</div>
    </fieldset>
  );
}
