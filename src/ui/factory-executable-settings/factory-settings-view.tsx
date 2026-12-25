import { type ReactNode, type SubmitEvent, useId } from "react";
import { ChoiceListView } from "../choice-list/choice-list-view.tsx";
import type { FactorySettingsModel } from "./factory-settings-view-model.ts";
import "./factory-settings-view.css";

function PathField({ field }: { field: FactorySettingsModel["pathField"] }) {
  const fieldId = useId();
  const submit = (event: SubmitEvent) => {
    event.preventDefault();
    field.submit?.();
  };
  return (
    <form onSubmit={submit}>
      <label htmlFor={fieldId}>{field.caption}</label>
      <input
        id={fieldId}
        type="text"
        spellCheck={false}
        autoComplete="off"
        value={field.text}
        onChange={(event) => field.type(event.target.value)}
      />
      <button type="submit" disabled={!field.submit}>
        {field.submitText}
      </button>
    </form>
  );
}

type FactorySettingsViewProps = {
  settings: FactorySettingsModel;
  /** Кнопка «Скрыть». */
  hideButton: ReactNode;
  /** Этапы конвейера фабрики. */
  pipeline: ReactNode;
};

export function FactorySettingsView({ settings, hideButton, pipeline }: FactorySettingsViewProps) {
  const { name, clones, pathField, location, foundText, troubleTexts, refusalText } = settings;
  const nameId = useId();
  return (
    <fieldset className="factory-settings" aria-labelledby={nameId}>
      <div className="factory-title">
        <h3 id={nameId}>{name}</h3>
        {hideButton}
      </div>
      {clones && <ChoiceListView list={clones} />}
      <PathField field={pathField} />
      {location && (
        <p className="quiet">
          {location.caption} <span className="path">{location.path}</span>
        </p>
      )}
      {foundText && <p>{foundText}</p>}
      {troubleTexts.map((text) => (
        <p key={text} className="trouble">
          {text}
        </p>
      ))}
      {refusalText && (
        <p role="alert" className="trouble">
          {refusalText}
        </p>
      )}
      {pipeline}
    </fieldset>
  );
}
