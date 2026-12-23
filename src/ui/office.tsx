import { type ReactNode, useEffect, useLayoutEffect, useState } from "react";
import { I18nextProvider, useTranslation } from "react-i18next";
import { useStore } from "zustand";
import type { FactoryList } from "../observation/contract.ts";
import { FactoryChoice } from "./factory-choice/factory-choice.tsx";
import { SearchPlaces } from "./factory-choice/search-places.tsx";
import { createSelectedFactory, findOpening } from "./factory-choice/selected-factory.ts";
import type { InterfaceTexts, Locale } from "./interface-texts.ts";
import "./office.css";
import type { OfficeRequests } from "./office-requests.ts";
import { usePageAddress } from "./settings-page/page-address.ts";
import { SettingsPage } from "./settings-page/settings-page.tsx";

type PagesProps = {
  connectionStatus: ReactNode;
  isConnected: boolean;
  /** Последний полученный список. Его нет, пока приложение ничего не прислало. */
  list: FactoryList | undefined;
  receivedAt: Date | undefined;
  requests: OfficeRequests;
};

type OfficeProps = PagesProps & { texts: { i18n: InterfaceTexts; locales: Locale[] } };

function useDocumentLanguage() {
  const { t, i18n } = useTranslation();
  const title = t("app.tabTitle");
  useEffect(() => {
    document.documentElement.lang = i18n.language;
    document.title = title;
  }, [i18n.language, title]);
}

// Requirement: app/connection / Последние сведения без связи
function StaleNote({ receivedAt }: { receivedAt: Date }) {
  const { t, i18n } = useTranslation();
  const time = new Intl.DateTimeFormat(i18n.language, { hour: "2-digit", minute: "2-digit" });
  return <p className="trouble">{t("connection.stale", { time: time.format(receivedAt) })}</p>;
}

function OfficePages({ locales, ...props }: PagesProps & { locales: Locale[] }) {
  const { connectionStatus, isConnected, list, receivedAt, requests } = props;
  const { t } = useTranslation();
  const [address, go] = usePageAddress();
  const [selectedFactory] = useState(createSelectedFactory);
  const { selected, choose, acceptFound } = useStore(selectedFactory);
  useDocumentLanguage();
  useLayoutEffect(() => {
    if (list) acceptFound(list.factories);
  }, [list, acceptFound]);

  return (
    <>
      <header>
        <strong>Gnomish Office</strong>
        {connectionStatus}
        {address === "/" && (
          <button type="button" aria-label={t("settings.open")} onClick={() => go("/settings")}>
            <span aria-hidden="true">⚙</span>
          </button>
        )}
      </header>
      <main>
        {address === "/settings" && <SettingsPage locales={locales} onBack={() => go("/")} />}
        {address === "/" && list && (
          <>
            {!isConnected && receivedAt && <StaleNote receivedAt={receivedAt} />}
            <FactoryChoice
              list={list}
              opening={findOpening(selected, list.factories)}
              onChoose={choose}
            />
            <SearchPlaces list={list} isConnected={isConnected} requests={requests} />
          </>
        )}
      </main>
    </>
  );
}

// Requirement: ui/factory-choice / Управление с клавиатуры
/** Всё, что человек видит на странице. Откуда взялись сведения, «Интерфейс» не знает. */
export function Office({ texts, ...pages }: OfficeProps) {
  return (
    <I18nextProvider i18n={texts.i18n}>
      <OfficePages locales={texts.locales} {...pages} />
    </I18nextProvider>
  );
}
