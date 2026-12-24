import { type ComponentProps, type ReactNode, useEffect, useState } from "react";
import { I18nextProvider, useTranslation } from "react-i18next";
import type { Clock } from "../shared/clock.ts";
import { MainPageView } from "./factory-choice/main-page-view.tsx";
import { type ReceivedNews, useMainPage } from "./factory-choice/main-page-view-model.ts";
import { createSelectedFactory } from "./factory-choice/selected-factory.ts";
import { FactoriesSectionView } from "./factory-executable-settings/factories-section-view.tsx";
import { useFactoriesSection } from "./factory-executable-settings/factories-section-view-model.ts";
import { FactorySettingsView } from "./factory-executable-settings/factory-settings-view.tsx";
import { useFactorySettings } from "./factory-executable-settings/factory-settings-view-model.ts";
import { officeName } from "./factory-overview/tab-title.ts";
import type { InterfaceTexts, Locale } from "./interface-texts.ts";
import type { OfficeRequests } from "./office-requests.ts";
import { OfficeView } from "./office-view.tsx";
import { PageAddress } from "./page-addresses.ts";
import { usePageAddress } from "./page-navigation.ts";
import { SettingsPageView } from "./settings-page/settings-page-view.tsx";
import { useSettingsPage } from "./settings-page/settings-page-view-model.ts";

type OfficePagesProps = {
  locales: Locale[];
  connectionStatus: ReactNode;
  /** Сведений нет, пока приложение ничего не прислало. */
  news: ReceivedNews | undefined;
  requests: OfficeRequests;
  clock: Clock;
};

type OfficeProps = Omit<OfficePagesProps, "locales"> & {
  texts: { i18n: InterfaceTexts; locales: Locale[] };
};

function useDocumentLanguage() {
  const { i18n } = useTranslation();
  useEffect(() => {
    document.documentElement.lang = i18n.language;
  }, [i18n.language]);
}

/** Заголовок вкладки, пока открыта эта страница. Без неё в нём остаётся название приложения. */
function useTabTitle(title: string) {
  useEffect(() => {
    document.title = title;
    return () => {
      document.title = officeName;
    };
  }, [title]);
}

// Здесь модели страниц встречаются с их видом. Чтобы заменить вид, достаточно подставить другие
// представления в этом файле.
function MainPage(settings: Parameters<typeof useMainPage>[0]) {
  const page = useMainPage(settings);
  useTabTitle(page.tabTitle);
  return <MainPageView page={page} />;
}

function FactorySettings(settings: Parameters<typeof useFactorySettings>[0]) {
  return <FactorySettingsView settings={useFactorySettings(settings)} />;
}

function FactoriesSection({ news, requests }: Pick<OfficePagesProps, "news" | "requests">) {
  const { list, details, isConnected = false } = news ?? {};
  const section = useFactoriesSection({ list, details, isConnected });
  const { factories, isChangeable } = section;
  return (
    <FactoriesSectionView section={section}>
      {factories.map(({ named, executable }) => (
        <FactorySettings key={named.id} {...{ named, executable, isChangeable, requests }} />
      ))}
    </FactoriesSectionView>
  );
}

type SettingsPageProps = Pick<OfficePagesProps, "locales"> &
  ComponentProps<typeof FactoriesSection> & { onBack: () => void };

function SettingsPage({ locales, onBack, ...sources }: SettingsPageProps) {
  return (
    <SettingsPageView page={useSettingsPage(locales, onBack)}>
      <FactoriesSection {...sources} />
    </SettingsPageView>
  );
}

function OfficePages(props: OfficePagesProps) {
  const { locales, connectionStatus, news, requests, clock } = props;
  const { t } = useTranslation();
  const [address, go] = usePageAddress();
  const [selectedFactory] = useState(createSelectedFactory);
  useDocumentLanguage();

  const isMainPage = address === PageAddress.main;
  const openSettings = () => go(PageAddress.settings);
  const settings = { label: t("settings.open"), open: openSettings };
  return (
    <OfficeView
      name={officeName}
      connectionStatus={connectionStatus}
      settings={isMainPage ? settings : undefined}
    >
      {isMainPage ? (
        news && <MainPage {...{ news, requests, clock, selectedFactory, openSettings }} />
      ) : (
        <SettingsPage {...{ locales, news, requests }} onBack={() => go(PageAddress.main)} />
      )}
    </OfficeView>
  );
}

/** Всё, что человек видит на странице. Откуда взялись сведения, «Интерфейс» не знает. */
export function Office({ texts, ...pages }: OfficeProps) {
  return (
    <I18nextProvider i18n={texts.i18n}>
      <OfficePages locales={texts.locales} {...pages} />
    </I18nextProvider>
  );
}
