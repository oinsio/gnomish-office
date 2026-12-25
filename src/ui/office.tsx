import { type ReactNode, useEffect, useState } from "react";
import { I18nextProvider, useTranslation } from "react-i18next";
import type { Clock } from "../shared/clock.ts";
import { MainPageView } from "./factory-choice/main-page-view.tsx";
import { type ReceivedNews, useMainPage } from "./factory-choice/main-page-view-model.ts";
import { createSelectedFactory } from "./factory-choice/selected-factory.ts";
import { FactoriesSectionView } from "./factory-executable-settings/factories-section-view.tsx";
import { useFactoriesSection } from "./factory-executable-settings/factories-section-view-model.ts";
import { FactorySettingsView } from "./factory-executable-settings/factory-settings-view.tsx";
import { useFactorySettings } from "./factory-executable-settings/factory-settings-view-model.ts";
import { type HidingButton, useFactoryHiding } from "./factory-hiding/factory-hiding-view-model.ts";
import { HiddenRecordsView } from "./factory-hiding/hidden-records-view.tsx";
import { HidingButtonView } from "./factory-hiding/hiding-button-view.tsx";
import { officeName } from "./factory-overview/tab-title.ts";
import { CheckIntervalView } from "./factory-pipeline/check-interval-view.tsx";
import { useCheckInterval } from "./factory-pipeline/check-interval-view-model.ts";
import { FactoryPipelineView } from "./factory-pipeline/factory-pipeline-view.tsx";
import { useFactoryPipeline } from "./factory-pipeline/factory-pipeline-view-model.ts";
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

type FactorySettingsProps = Parameters<typeof useFactorySettings>[0] & {
  hideButton: HidingButton;
  pipelines: ReceivedNews["pipelines"];
  clock: Clock;
};

function FactorySettings({ hideButton, pipelines, clock, ...settings }: FactorySettingsProps) {
  const { factory } = settings.named;
  return (
    <FactorySettingsView
      settings={useFactorySettings(settings)}
      hideButton={<HidingButtonView button={hideButton} />}
      pipeline={
        <FactoryPipelineView pipeline={useFactoryPipeline({ factory, pipelines, clock })} />
      }
    />
  );
}

type FactoriesSectionProps = Pick<OfficePagesProps, "news" | "requests" | "clock">;

function FactoriesSection({ news, requests, clock }: FactoriesSectionProps) {
  const { list, details, pipelines, isConnected = false } = news ?? {};
  const hiding = useFactoryHiding({ list, isConnected, requests });
  const { announcement, hideFactory } = hiding;
  const section = useFactoriesSection({ list, details, isConnected, announcement });
  const { factories, isChangeable } = section;
  const interval = useCheckInterval({ pipelines, isConnected, requests });
  return (
    <FactoriesSectionView section={section}>
      {interval && <CheckIntervalView interval={interval} />}
      {factories.map(({ named, executable }) => (
        <FactorySettings
          key={named.id}
          {...{ named, executable, isChangeable, requests, pipelines, clock }}
          hideButton={hideFactory(named.factory)}
        />
      ))}
      <HiddenRecordsView hiding={hiding} />
    </FactoriesSectionView>
  );
}

type SettingsPageProps = Pick<OfficePagesProps, "locales"> &
  FactoriesSectionProps & { onBack: () => void };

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
        <SettingsPage {...{ locales, news, requests, clock }} onBack={() => go(PageAddress.main)} />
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
