import type { ReactNode } from "react";
import "./office-view.css";

type OfficeViewProps = {
  name: string;
  connectionStatus: ReactNode;
  /** Кнопка настроек. На самой странице настроек её нет. */
  settings: { label: string; open: () => void } | undefined;
  children: ReactNode;
};

/** Общее для всех страниц: название, связь и кнопка настроек. */
export function OfficeView({ name, connectionStatus, settings, children }: OfficeViewProps) {
  return (
    <>
      <header>
        <strong>{name}</strong>
        {connectionStatus}
        {settings && (
          <button type="button" aria-label={settings.label} onClick={settings.open}>
            <span aria-hidden="true">⚙</span>
          </button>
        )}
      </header>
      <main>{children}</main>
    </>
  );
}
