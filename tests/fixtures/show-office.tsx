import { act, render, screen } from "@testing-library/react";
import userEvent, { type UserEvent } from "@testing-library/user-event";
import type {
  AwaitingKnowledge,
  AwaitingTasks,
  Factory,
  FactoryDetails,
  FactoryExecutable,
  FactoryList,
} from "../../src/observation/contract.ts";
import type { TaskDocuments } from "../../src/observation/documents-contract.ts";
import type { StageLaws } from "../../src/observation/law-contract.ts";
import type { PipelineKnowledge, Pipelines } from "../../src/observation/pipeline-contract.ts";
import type { TaskLaws } from "../../src/observation/task-law-contract.ts";
import { modelSets } from "../../src/scene/model-sets.ts";
import type { SceneAccess } from "../../src/scene/scene-access.ts";
import type { Chance } from "../../src/shared/chance.ts";
import { type Clock, Temporal } from "../../src/shared/clock.ts";
import { prepareTexts } from "../../src/ui/interface-texts.ts";
import en from "../../src/ui/locales/en.json";
import ru from "../../src/ui/locales/ru.json";
import { Office } from "../../src/ui/office.tsx";
import type { OfficeRequests } from "../../src/ui/office-requests.ts";
import { factory, factoryList } from "./factory-lists.ts";
import { createFakeScene } from "./fake-scene.ts";
import { pipelineOf } from "./situations.ts";

const localeFiles: Record<string, unknown> = { "en.json": en, "ru.json": ru };

type Shown = {
  list?: FactoryList | undefined;
  details?: FactoryDetails | undefined;
  awaiting?: AwaitingTasks | undefined;
  pipelines?: Pipelines | undefined;
  documents?: TaskDocuments | undefined;
  laws?: StageLaws | undefined;
  taskLaws?: TaskLaws | undefined;
  isConnected?: boolean;
  requests?: Partial<OfficeRequests>;
  files?: Record<string, unknown>;
  language?: string;
  scene?: SceneAccess;
  chance?: Chance;
  clock?: Clock;
};

const noAnswer = async () => ({ outcome: "noAnswer" as const });
const silentRequests: OfficeRequests = {
  addPlace: noAnswer,
  removePlace: noAnswer,
  openFolder: noAnswer,
  showFactory: () => undefined,
  showTask: () => undefined,
  showStage: () => undefined,
  showLawSwitch: () => undefined,
  readLawFile: noAnswer,
  readLawStage: noAnswer,
  readSharedInstructions: noAnswer,
  chooseClone: noAnswer,
  choosePath: noAnswer,
  hide: noAnswer,
  reveal: noAnswer,
  setCheckInterval: noAnswer,
  refreshAwaiting: noAnswer,
};

/** На часах человека 14:05 пятнадцатого января. */
const usualClock: Clock = {
  now: () => Temporal.Instant.from("2026-01-15T09:05:00Z"),
  timeZone: () => "Asia/Yekaterinburg",
};

/** Браузер на светлом устройстве. В jsdom этого признака нет. */
globalThis.matchMedia ??= () =>
  ({ matches: false, addEventListener: () => {}, removeEventListener: () => {} }) as never;

/** Показывает страницу с одной фабрикой `bakery`, если тест не назвал другого. */
export function showOffice(shown: Shown = {}) {
  const { files = localeFiles, language = "ru", clock = usualClock } = shown;
  const { scene = createFakeScene().access, chance = () => 0 } = shown;
  const texts = prepareTexts(files, { chosen: language, preferred: [] }, modelSets);
  const page = (changed: Shown) => {
    const {
      isConnected = true,
      requests,
      details,
      awaiting,
      pipelines,
      documents,
      laws,
      taskLaws,
      ...rest
    } = { ...shown, ...changed };
    const list = "list" in rest ? rest.list : factoryList([factory("bakery")]);
    return (
      <Office
        texts={texts}
        connectionStatus={<p>Состояние связи</p>}
        news={
          list && {
            list,
            details,
            awaiting,
            pipelines,
            documents,
            laws,
            taskLaws,
            isConnected,
            receivedAt: clock.now(),
          }
        }
        clock={clock}
        scene={scene}
        chance={chance}
        requests={{ ...silentRequests, ...requests }}
      />
    );
  };
  const { rerender } = render(page({}));
  return {
    user: userEvent.setup(),
    /** Меняет язык, не уходя со страницы. */
    speak: (language: string) => act(async () => void (await texts.i18n.changeLanguage(language))),
    update: (changed: Shown) => rerender(page(changed)),
  };
}

export function openSettings(shown: Shown = {}) {
  history.replaceState(null, "", "/settings");
  return showOffice(shown);
}

/** Меняет русский язык страницы настроек на английский. */
export async function chooseEnglish(user: UserEvent) {
  await user.click(screen.getByRole("button", { name: /^Язык: / }));
  await user.click(screen.getByRole("option", { name: "🇺🇸 English" }));
}

export const heading = () => screen.queryByRole("heading", { level: 1 })?.textContent;
export const factoryRow = () => screen.getByRole("button", { name: /^Фабрика: / });

const usualExecutable: FactoryExecutable = {
  clones: ["/code/bakery"],
  clone: "/code/bakery",
  path: ".gnomish/factory/gnomish",
  location: { path: "/code/bakery/.gnomish/factory/gnomish", presence: "found" },
};

type Known = Partial<Omit<FactoryDetails["factories"][number], "executable">> & {
  executable?: Partial<FactoryExecutable>;
};

/** Сведения о работающих фабриках, у которых всё на месте, кроме названного. */
export const factoryDetails = (
  known: Known[],
  brokenExecutablesFile: string | null = null,
): FactoryDetails => ({
  factories: known.map(({ executable, ...named }) => ({
    factory: factory("bakery"),
    report: { status: "running" },
    tasksInProgress: [],
    slotCount: 0,
    handedTasks: [],
    ...named,
    executable: { ...usualExecutable, ...executable },
  })),
  brokenExecutablesFile,
  observedSince: "2026-01-15T09:00:00Z",
});

/** Известно, что ждёт столько задач. Сведения получены в 14:05 по часам человека. */
export function knownTasks(count: number): Extract<AwaitingKnowledge, { state: "known" }> {
  const tasks = Array.from({ length: count }, (_, index) => ({
    taskId: `github:anna/bakery#${155 + index}`,
    taskNumber: String(155 + index),
    title: `Задача ${155 + index}`,
    stopReason: "escalation" as const,
  }));
  return {
    state: "known",
    list: { tasks, mayBeIncomplete: false },
    receivedAt: "2026-01-15T09:05:00Z",
  };
}

export const awaitingOf = (
  knowledge: AwaitingKnowledge,
  { about = factory("bakery"), isAsking = false } = {},
): AwaitingTasks => [{ factory: about, knowledge, isAsking }];

const conveyorCommit = {
  commit: "3bb10ebb00000000000000000000000000000000",
  committedAt: "2026-01-14T21:30:00Z",
};

/** Известный конвейер из этапов с этими именами. */
export const knownPipeline = (names: string[], workLimit = 10): PipelineKnowledge => ({
  state: "known",
  pipeline: pipelineOf(names),
  workLimit,
  ...conveyorCommit,
});

export const pipelinesOf = (...known: [Factory, PipelineKnowledge][]): Pipelines => ({
  factories: known.map(([about, knowledge]) => ({ factory: about, knowledge })),
  checkIntervalSeconds: 60,
  brokenSettingsFile: null,
});
