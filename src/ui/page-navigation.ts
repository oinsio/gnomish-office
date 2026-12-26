import { useEffect, useState } from "react";
import { type Factory, factorySchema } from "../observation/contract.ts";
import { PageAddress } from "./page-addresses.ts";

const returned = "popstate" satisfies keyof WindowEventMap;

/** Открытая страница. Адрес цеха называет фабрику, но в нём могла оказаться ошибка. */
type OpenPage =
  | { address: typeof PageAddress.main }
  | { address: typeof PageAddress.settings }
  | { address: typeof PageAddress.workshop; factory: Factory | undefined };

/** Как называются части адреса цеха. */
const Part = { home: "home", project: "project", instance: "instance" } as const;

// Requirement: ui/workshop-entry / Адрес цеха
function writeWorkshopAddress({ home, project, instanceName }: Factory): string {
  const parts = { [Part.home]: home, [Part.project]: project, [Part.instance]: instanceName };
  return `${PageAddress.workshop}?${new URLSearchParams(parts)}`;
}

function readFactory(query: string): Factory | undefined {
  const parts = new URLSearchParams(query);
  return factorySchema.safeParse({
    home: parts.get(Part.home),
    project: parts.get(Part.project),
    instanceName: parts.get(Part.instance),
  }).data;
}

function readPage(): OpenPage {
  switch (location.pathname) {
    case PageAddress.settings:
      return { address: PageAddress.settings };
    case PageAddress.workshop:
      return { address: PageAddress.workshop, factory: readFactory(location.search) };
    default:
      return { address: PageAddress.main };
  }
}

/** Пометка в истории браузера: в цех вошли с главной страницы, и она стоит в истории перед ним. */
const enteredFromMain = "entered-from-main";

export type PageNavigation = {
  page: OpenPage;
  openMain: () => void;
  openSettings: () => void;
  enterWorkshop: (factory: Factory) => void;
  leaveWorkshop: () => void;
};

/** Открытая страница и переходы. Они попадают в историю, поэтому работает и кнопка «Назад» браузера. */
export function usePageNavigation(): PageNavigation {
  const [page, setPage] = useState(readPage);
  useEffect(() => {
    const onReturn = () => setPage(readPage());
    addEventListener(returned, onReturn);
    return () => removeEventListener(returned, onReturn);
  }, []);

  function go(address: string, mark: string | null = null) {
    history.pushState(mark, "", address);
    setPage(readPage());
  }

  function leaveWorkshop() {
    if (history.state !== enteredFromMain) return go(PageAddress.main);
    // Страница сменяется сразу, а история чуть позже. Второе быстрое нажатие уже ничего не найдёт.
    setPage({ address: PageAddress.main });
    history.back();
  }

  return {
    page,
    openMain: () => go(PageAddress.main),
    openSettings: () => go(PageAddress.settings),
    enterWorkshop: (factory) => go(writeWorkshopAddress(factory), enteredFromMain),
    leaveWorkshop,
  };
}
