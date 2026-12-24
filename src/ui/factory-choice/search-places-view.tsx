import { type SubmitEvent, useId } from "react";
import { FolderDialogView } from "./folder-dialog-view.tsx";
import type { SearchPlacesModel } from "./search-places-view-model.ts";
import "./search-places-view.css";

function PlaceRow({ place }: { place: SearchPlacesModel["places"][number] }) {
  const { path, troubleText, unreadableFolders, removal } = place;
  return (
    <li>
      <div className="search-place">
        <span className="path">{path}</span>
        {troubleText && <span className="trouble">{troubleText}</span>}
        {removal && (
          <button
            type="button"
            aria-label={removal.label}
            disabled={!removal.act}
            onClick={removal.act}
          >
            {removal.text}
          </button>
        )}
      </div>
      {unreadableFolders.map((folder) => (
        <p key={folder.path} className="trouble">
          {folder.text}
        </p>
      ))}
    </li>
  );
}

function PathField({ field }: { field: SearchPlacesModel["pathField"] }) {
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
        placeholder={field.example}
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

export function SearchPlacesView({ search }: { search: SearchPlacesModel }) {
  const { title, places, brokenFileText, pathField } = search;
  const { refusalText, pickFolder, hintText, dialog } = search;
  return (
    <section className="search-places">
      <h2>{title}</h2>
      <ul>
        {places.map((place) => (
          <PlaceRow key={place.path} place={place} />
        ))}
      </ul>
      {brokenFileText && <p className="trouble">{brokenFileText}</p>}
      <PathField field={pathField} />
      {refusalText && (
        <p role="alert" className="trouble">
          {refusalText}
        </p>
      )}
      <button type="button" disabled={!pickFolder.act} onClick={pickFolder.act}>
        {pickFolder.text}
      </button>
      {hintText && <p className="quiet">{hintText}</p>}
      {dialog && <FolderDialogView dialog={dialog} />}
    </section>
  );
}
