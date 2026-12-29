import type { MouseEvent, ReactNode } from "react";
import type { TextLink } from "./formatted-text-view-model.ts";

/** Ссылка на сайт открывается в новой вкладке, а файл показывает то же окно. */
export function TextLinkView({ link, children }: { link: TextLink; children: ReactNode }) {
  if (link.site !== undefined) {
    return (
      <a href={link.site} target="_blank" rel="noopener noreferrer">
        {children}
      </a>
    );
  }
  const openHere = (event: MouseEvent) => {
    event.preventDefault();
    link.open();
  };
  return (
    // biome-ignore lint/a11y/useValidAnchor: у файла нет своего адреса, а для человека это ссылка
    <a href="#" onClick={openHere}>
      {children}
    </a>
  );
}
