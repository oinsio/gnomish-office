import type { MouseEvent } from "react";
import type { WorkshopEntryModel } from "./workshop-entry-view-model.ts";
import "./workshop-entry-view.css";

/** Человек хочет открыть ссылку в новой вкладке, и это делает сам браузер. */
const isForNewTab = ({ metaKey, ctrlKey, shiftKey }: MouseEvent) => metaKey || ctrlKey || shiftKey;

export function WorkshopEntryView({ entry }: { entry: WorkshopEntryModel }) {
  const { text, enter, obstacle, settings } = entry;
  const onLinkClick = (event: MouseEvent) => {
    if (isForNewTab(event)) return;
    event.preventDefault();
    settings.open();
  };
  return (
    <section className="workshop-entry">
      <button type="button" className="main" disabled={!enter} onClick={enter}>
        {text}
      </button>
      {obstacle && (
        <div className="workshop-obstacle">
          {obstacle.title && <p>{obstacle.title}</p>}
          <p className="quiet">{obstacle.text}</p>
          {obstacle.isFixedInSettings && (
            <a href={settings.address} onClick={onLinkClick}>
              {settings.text}
            </a>
          )}
        </div>
      )}
    </section>
  );
}
