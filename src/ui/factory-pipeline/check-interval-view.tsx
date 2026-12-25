import { type SubmitEvent, useId } from "react";
import type { CheckIntervalModel } from "./check-interval-view-model.ts";
import "./check-interval-view.css";

/** Поле «Проверять этапы каждые … секунд», а под ним причина, по которой его не изменить. */
export function CheckIntervalView({ interval }: { interval: CheckIntervalModel }) {
  const { caption, text, type, submitText, submit } = interval;
  const { brokenFileText, hintText, refusalText } = interval;
  const beforeId = useId();
  const afterId = useId();
  const save = (event: SubmitEvent) => {
    event.preventDefault();
    submit?.();
  };
  return (
    <form className="check-interval" onSubmit={save}>
      <span id={beforeId}>{caption.before}</span>
      <input
        type="text"
        inputMode="numeric"
        autoComplete="off"
        aria-labelledby={`${beforeId} ${afterId}`}
        value={text}
        disabled={!submit}
        onChange={(event) => type(event.target.value)}
      />
      <span id={afterId}>{caption.after}</span>
      <button type="submit" disabled={!submit}>
        {submitText}
      </button>
      {brokenFileText && <p className="trouble">{brokenFileText}</p>}
      {hintText && <p className="quiet">{hintText}</p>}
      {refusalText && (
        <p role="alert" className="trouble">
          {refusalText}
        </p>
      )}
    </form>
  );
}
