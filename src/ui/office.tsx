import { type ReactNode, useEffect, useState } from "react";
import { I18nextProvider, useTranslation } from "react-i18next";
import { factoryKey, isSameFactory, Knowledge } from "../observation/contract.ts";
import { findModelSet } from "../scene/model-sets.ts";
import type { SceneAccess } from "../scene/scene-access.ts";
import type { SceneTheme } from "../scene/scene-order.ts";
import { ThingKind } from "../scene/thing-choice.ts";
import type { Chance } from "../shared/chance.ts";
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
import { type ListedStagePlace, useOpenedStage } from "./factory-pipeline/opened-stage.ts";
import { findPipelineKnowledge } from "./factory-pipeline/pipeline-knowledge.ts";
import { useOpenedWindow } from "./hall-window/opened-window.ts";
import type { InterfaceTexts, Locale } from "./interface-texts.ts";
import { useLastKnown } from "./last-known.ts";
import { type Look, type LookChoice, useLookChoice } from "./look-settings/look-choice.ts";
import { LookSettingsView } from "./look-settings/look-settings-view.tsx";
import { useLookSettings } from "./look-settings/look-settings-view-model.ts";
import { useDocumentLook, useShownTheme } from "./look-settings/shown-theme.ts";
import type { OfficeRequests } from "./office-requests.ts";
import { OfficeView } from "./office-view.tsx";
import { PageAddress } from "./page-addresses.ts";
import { usePageNavigation } from "./page-navigation.ts";
import { SettingsPageView } from "./settings-page/settings-page-view.tsx";
import { useSettingsPage } from "./settings-page/settings-page-view-model.ts";
import { StageWindowView } from "./stage-window/stage-window-view.tsx";
import { useStageWindowModel } from "./stage-window/stage-window-view-model.ts";
import { TaskCardView } from "./task-card/task-card-view.tsx";
import { useTaskCard } from "./task-card/task-card-view-model.ts";
import { WorkshopHallView } from "./workshop/workshop-hall-view.tsx";
import { useWorkshopHall } from "./workshop/workshop-hall-view-model.ts";
import { WorkshopPageView } from "./workshop/workshop-page-view.tsx";
import { useWorkshopPage } from "./workshop/workshop-page-view-model.ts";

type OfficePagesProps = {
  locales: Locale[];
  connectionStatus: ReactNode;
  /** Сведений нет, пока приложение ничего не прислало. */
  news: ReceivedNews | undefined;
  requests: OfficeRequests;
  clock: Clock;
  scene: SceneAccess;
  chance: Chance;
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

function StageWindow(settings: Parameters<typeof useStageWindowModel>[0]) {
  return <StageWindowView window={useStageWindowModel(settings)} />;
}

type FactorySettingsProps = Parameters<typeof useFactorySettings>[0] &
  Omit<Parameters<typeof useFactoryPipeline>[0], "factory"> & { hideButton: HidingButton };

function FactorySettings(props: FactorySettingsProps) {
  const { hideButton, pipelines, clock, stageWindow, ...settings } = props;
  const { factory } = settings.named;
  return (
    <FactorySettingsView
      settings={useFactorySettings(settings)}
      hideButton={<HidingButtonView button={hideButton} />}
      pipeline={
        <FactoryPipelineView
          pipeline={useFactoryPipeline({ factory, pipelines, clock, stageWindow })}
        />
      }
    />
  );
}

type ListedStageWindowProps = Omit<Parameters<typeof useStageWindowModel>[0], "known"> & {
  pipelines: ReceivedNews["pipelines"];
};

// Requirement: ui/stage-window / Окно этапа на странице настроек
/** Окно этапа из списка этапов. Если конвейер пропал, в окне остаётся последний известный. */
function ListedStageWindow({ pipelines, ...chosen }: ListedStageWindowProps) {
  const knowledge = findPipelineKnowledge(pipelines, chosen.factory);
  const known = useLastKnown(knowledge.state === Knowledge.known ? knowledge : undefined);
  return known && <StageWindow {...chosen} known={known} />;
}

const stageKey = ({ factory, stage }: ListedStagePlace) => `${factoryKey(factory)} ${stage}`;

type FactoriesSectionProps = Pick<OfficePagesProps, "news" | "requests" | "clock">;

function FactoriesSection({ news, requests, clock }: FactoriesSectionProps) {
  const { list, details, pipelines, laws, isConnected = false } = news ?? {};
  const stageWindow = useOpenedStage();
  const { opened } = stageWindow;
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
          stageWindow={{
            open: (stage) => stageWindow.open({ factory: named.factory, stage }),
            closedStage: stageWindow.closedStageOf(named.factory),
          }}
        />
      ))}
      <HiddenRecordsView hiding={hiding} />
      {opened && (
        <ListedStageWindow
          key={stageKey(opened)}
          {...opened}
          {...{ pipelines, laws, requests, clock }}
          close={stageWindow.close}
        />
      )}
    </FactoriesSectionView>
  );
}

type SettingsPageProps = Pick<OfficePagesProps, "locales"> &
  FactoriesSectionProps & { lookChoice: LookChoice; onBack: () => void };

function SettingsPage({ locales, lookChoice, onBack, ...sources }: SettingsPageProps) {
  return (
    <SettingsPageView page={useSettingsPage(locales, onBack)}>
      <LookSettingsView settings={useLookSettings(lookChoice)} />
      <FactoriesSection {...sources} />
    </SettingsPageView>
  );
}

type WorkshopPageProps = Parameters<typeof useWorkshopPage>[0] &
  Pick<OfficePagesProps, "connectionStatus" | "clock" | "chance"> & {
    details: ReceivedNews["details"];
    awaiting: ReceivedNews["awaiting"];
    documents: ReceivedNews["documents"];
    laws: ReceivedNews["laws"];
    taskLaws: ReceivedNews["taskLaws"];
    requests: OfficeRequests;
    look: Look;
    theme: SceneTheme;
  };

type WorkshopHallProps = Omit<Parameters<typeof useWorkshopHall>[0], "choose" | "isWindowOpen"> &
  Pick<Parameters<typeof useTaskCard>[0], "documents" | "requests"> & {
    window: ReturnType<typeof useOpenedWindow>;
  };

function WorkshopHall({ window, ...settings }: WorkshopHallProps) {
  const { opened, open, close, openStageFromCard, isBackInCard } = window;
  const isWindowOpen = opened !== undefined;
  const hall = useWorkshopHall({ ...settings, choose: open, isWindowOpen });
  const { factory, known, details, awaiting, documents, requests, clock } = settings;
  const { pipeline } = known;
  const isCardOpen = opened?.kind === ThingKind.cube;
  // Пока открыто окно этапа из карточки, карточка помнит свою задачу, но её не видно.
  const cardNumber = isCardOpen ? opened.name : window.fromCard?.taskNumber;
  const card = cardNumber !== undefined && (
    <TaskCard
      key={cardNumber}
      taskNumber={cardNumber}
      isShown={isCardOpen}
      {...{ factory, pipeline, details, awaiting, documents, requests, clock, close }}
      shownTasks={hall.shownTasks}
      openStageLaw={openStageFromCard}
      isBackFromStage={isBackInCard}
    />
  );
  return (
    <WorkshopHallView hall={hall} isWindowOpen={isWindowOpen}>
      {card}
    </WorkshopHallView>
  );
}

type TaskCardProps = Parameters<typeof useTaskCard>[0] & { isShown: boolean };

function TaskCard({ isShown, ...settings }: TaskCardProps) {
  const card = useTaskCard(settings);
  return isShown && <TaskCardView card={card} />;
}

function WorkshopPage(props: WorkshopPageProps) {
  const { connectionStatus, details, awaiting, documents, laws, taskLaws, ...settings } = props;
  const page = useWorkshopPage(settings);
  const { scene, look, theme, clock, chance, requests } = settings;
  const { ready } = page;
  const window = useOpenedWindow();
  const { opened, close } = window;
  const lastReady = useLastKnown(ready && { factory: ready.factory, known: ready.known });
  const report =
    ready &&
    details?.factories.find(({ factory }) => isSameFactory(factory, ready.factory))?.report;
  return (
    <WorkshopPageView page={page} connectionStatus={connectionStatus}>
      {ready && (
        <WorkshopHall
          key={factoryKey(ready.factory)}
          {...{ ...ready, details, awaiting, documents, requests, report }}
          {...{ scene, look, theme, clock, chance, window }}
          modelSet={findModelSet(look["model-set"])}
        />
      )}
      {opened?.kind === ThingKind.stationLabel && lastReady && (
        <StageWindow
          stage={opened.name}
          {...lastReady}
          {...{ laws, requests, clock, close }}
          workshop={{ details, awaiting, taskLaws }}
          fromCard={window.fromCard}
        />
      )}
    </WorkshopPageView>
  );
}

function OfficePages(props: OfficePagesProps) {
  const { locales, connectionStatus, news, requests, clock, scene, chance } = props;
  const { t } = useTranslation();
  const { page, openMain, openSettings, enterWorkshop, leaveWorkshop } = usePageNavigation();
  const [selectedFactory] = useState(createSelectedFactory);
  const lookChoice = useLookChoice();
  const { look } = lookChoice;
  const theme = useShownTheme(look.theme);
  useDocumentLook(theme, look["accent-color"]);
  useDocumentLanguage();

  if (page.address === PageAddress.workshop) {
    return (
      <WorkshopPage
        key={page.factory && factoryKey(page.factory)}
        {...{ connectionStatus, requests, clock, scene, chance, look, theme }}
        factory={page.factory}
        list={news?.list}
        details={news?.details}
        awaiting={news?.awaiting}
        documents={news?.documents}
        laws={news?.laws}
        taskLaws={news?.taskLaws}
        pipelines={news?.pipelines}
        chooseFactory={selectedFactory.getState().choose}
        leave={leaveWorkshop}
      />
    );
  }
  const isMainPage = page.address === PageAddress.main;
  const settings = { label: t("settings.open"), open: openSettings };
  const mainPage = { requests, clock, selectedFactory, scene, openSettings, enterWorkshop };
  return (
    <OfficeView
      name={officeName}
      connectionStatus={connectionStatus}
      settings={isMainPage ? settings : undefined}
    >
      {isMainPage ? (
        news && <MainPage {...mainPage} news={news} />
      ) : (
        <SettingsPage {...{ locales, news, requests, clock, lookChoice }} onBack={openMain} />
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
