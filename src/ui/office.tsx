import { type ReactNode, useEffect, useState } from "react";
import { I18nextProvider, useTranslation } from "react-i18next";
import { MainPageView } from "./factory-choice/main-page-view.tsx";
import { type ReceivedList, useMainPage } from "./factory-choice/main-page-view-model.ts";
import { createSelectedFactory } from "./factory-choice/selected-factory.ts";
import type { InterfaceTexts, Locale } from "./interface-texts.ts";
import type { OfficeRequests } from "./office-requests.ts";
import { OfficeView } from "./office-view.tsx";
import { PageAddress } from "./page-addresses.ts";
import { usePageAddress } from "./settings-page/page-address.ts";
import { SettingsPageView } from "./settings-page/settings-page-view.tsx";
import { useSettingsPage } from "./settings-page/settings-page-view-model.ts";

const officeName = "Gnomish Office";

type OfficePagesProps = {
  locales: Locale[];
  connectionStatus: ReactNode;
  /** Списка нет, пока приложение ничего не прислало. */
  received: ReceivedList | undefined;
  requests: OfficeRequests;
  /** Часовой пояс, в котором человек видит время. */
  timeZone: string;
};

type OfficeProps = Omit<OfficePagesProps, "locales"> & {
  texts: { i18n: InterfaceTexts; locales: Locale[] };
};

function useDocumentLanguage() {
  const { t, i18n } = useTranslation();
  const title = t("app.tabTitle");
  useEffect(() => {
    document.documentElement.lang = i18n.language;
    document.title = title;
  }, [i18n.language, title]);
}

// Здесь модели страниц встречаются с их видом. Чтобы заменить вид, достаточно подставить другие
// представления в этом файле.
function MainPage(settings: Parameters<typeof useMainPage>[0]) {
  return <MainPageView page={useMainPage(settings)} />;
}

function SettingsPage({ locales, onBack }: { locales: Locale[]; onBack: () => void }) {
  return <SettingsPageView page={useSettingsPage(locales, onBack)} />;
}

function OfficePages(props: OfficePagesProps) {
  const { locales, connectionStatus, received, requests, timeZone } = props;
  const { t } = useTranslation();
  const [address, go] = usePageAddress();
  const [selectedFactory] = useState(createSelectedFactory);
  useDocumentLanguage();

  const isMainPage = address === PageAddress.main;
  const settings = { label: t("settings.open"), open: () => go(PageAddress.settings) };
  return (
    <OfficeView
      name={officeName}
      connectionStatus={connectionStatus}
      settings={isMainPage ? settings : undefined}
    >
      {isMainPage ? (
        received && <MainPage {...{ received, requests, timeZone, selectedFactory }} />
      ) : (
        <SettingsPage locales={locales} onBack={() => go(PageAddress.main)} />
      )}
    </OfficeView>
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
