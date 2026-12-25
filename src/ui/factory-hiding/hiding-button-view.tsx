import type { HidingButton } from "./factory-hiding-view-model.ts";

/** Кнопка «Скрыть» или «Вернуть», а под ней причина отказа. */
export function HidingButtonView({ button }: { button: HidingButton }) {
  const { text, label, act, refusalText } = button;
  return (
    <>
      <button type="button" aria-label={label} disabled={!act} onClick={act}>
        {text}
      </button>
      {refusalText && (
        <p role="alert" className="trouble">
          {refusalText}
        </p>
      )}
    </>
  );
}
