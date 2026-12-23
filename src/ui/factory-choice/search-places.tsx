import { type SubmitEvent, useId, useState } from "react";
import { useTranslation } from "react-i18next";
import type { FactoryList, PlaceChange, SearchPlace } from "../../observation/contract.ts";
import type { NoAnswer, OfficeRequests } from "../office-requests.ts";
import { FolderDialog } from "./folder-dialog.tsx";
import "./search-places.css";

type SearchPlacesProps = {
  list: FactoryList;
  isConnected: boolean;
  requests: OfficeRequests;
};

function PlaceRow({ place, onRemove }: { place: SearchPlace; onRemove: (() => void) | undefined }) {
  const { t } = useTranslation();
  const { home, isDefault, availability, unreadableFolders } = place;
  return (
    <li>
      <div className="search-place">
        <span className="path">{home}</span>
        {availability !== "available" && (
          <span className="trouble">{t(`places.availability.${availability}`)}</span>
        )}
        {!isDefault && (
          <button
            type="button"
            aria-label={t("places.removePlace", { path: home })}
            disabled={!onRemove}
            onClick={onRemove}
          >
            {t("places.remove")}
          </button>
        )}
      </div>
      {unreadableFolders.map((path) => (
        <p key={path} className="trouble">
          {t("places.unreadableFolder", { path })}
        </p>
      ))}
    </li>
  );
}

/** Почему место не изменилось. Если изменилось, текста нет. */
function useRefusalText() {
  const { t } = useTranslation();
  return (change: PlaceChange | NoAnswer): string | undefined => {
    switch (change.outcome) {
      case "changed":
        return undefined;
      case "refused":
        return t(`places.refusal.${change.reason}`);
      case "notSaved":
        return t("places.refusal.notSaved", { file: change.file });
      case "fileBroken":
        return t("places.fileBroken", { file: change.file });
      case "noAnswer":
        return t("places.refusal.noAnswer");
    }
  };
}

function PathField({
  canChange,
  path,
  onType,
  onSubmit,
}: {
  canChange: boolean;
  path: string;
  onType: (path: string) => void;
  onSubmit: () => void;
}) {
  const { t } = useTranslation();
  const fieldId = useId();
  const submit = (event: SubmitEvent) => {
    event.preventDefault();
    if (canChange) onSubmit();
  };
  return (
    <form onSubmit={submit}>
      <label htmlFor={fieldId}>{t("places.path")}</label>
      <input
        id={fieldId}
        type="text"
        placeholder="~/.gnomish"
        spellCheck={false}
        autoComplete="off"
        value={path}
        onChange={(event) => onType(event.target.value)}
      />
      <button type="submit" disabled={!canChange}>
        {t("places.add")}
      </button>
    </form>
  );
}

// Requirement: ui/factory-choice / Страница без фабрик
/** Где приложение ищет фабрики. Здесь человек добавляет и убирает места поиска. */
export function SearchPlaces({ list, isConnected, requests }: SearchPlacesProps) {
  const { t } = useTranslation();
  const [path, setPath] = useState("");
  const [lastChange, setLastChange] = useState<PlaceChange | NoAnswer>();
  const [isPicking, setIsPicking] = useState(false);
  const refusalText = useRefusalText();
  const { searchPlaces, brokenPlacesFile } = list;
  const canChange = isConnected && !brokenPlacesFile;

  const add = async (added: string) => {
    setPath(added);
    const change = await requests.addPlace(added);
    setLastChange(change);
    if (change.outcome === "changed") setPath("");
  };
  const remove = async (home: string) => setLastChange(await requests.removePlace(home));

  const refusal = lastChange && refusalText(lastChange);
  return (
    <section className="search-places">
      <h2>{t("places.title")}</h2>
      <ul>
        {searchPlaces.map((place) => (
          <PlaceRow
            key={place.home}
            place={place}
            onRemove={canChange ? () => remove(place.home) : undefined}
          />
        ))}
      </ul>
      {brokenPlacesFile && (
        <p className="trouble">{t("places.fileBroken", { file: brokenPlacesFile })}</p>
      )}
      <PathField canChange={canChange} path={path} onType={setPath} onSubmit={() => add(path)} />
      {refusal && (
        <p role="alert" className="trouble">
          {refusal}
        </p>
      )}
      <button type="button" disabled={!canChange} onClick={() => setIsPicking(true)}>
        {t("places.pick")}
      </button>
      {!isConnected && <p className="quiet">{t("connection.neededForPlaces")}</p>}
      {isPicking && (
        <FolderDialog
          isConnected={isConnected}
          openFolder={requests.openFolder}
          onChoose={add}
          onClose={() => setIsPicking(false)}
        />
      )}
    </section>
  );
}
