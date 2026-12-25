import { render, screen } from "@testing-library/react";
import userEvent, { type UserEvent } from "@testing-library/user-event";
import type {
  AwaitingKnowledge,
  AwaitingTasks,
  Factory,
  FactoryDetails,
  FactoryExecutable,
  FactoryList,
  StatusReport,
} from "../../src/observation/contract.ts";
import type { Pipelines } from "../../src/observation/pipeline-contract.ts";
import { type Clock, Temporal } from "../../src/shared/clock.ts";
import { prepareTexts } from "../../src/ui/interface-texts.ts";
import en from "../../src/ui/locales/en.json";
import ru from "../../src/ui/locales/ru.json";
import { Office } from "../../src/ui/office.tsx";
import type { OfficeRequests } from "../../src/ui/office-requests.ts";
import { factory, factoryList } from "./factory-lists.ts";

const localeFiles: Record<string, unknown> = { "en.json": en, "ru.json": ru };

type Shown = {
  list?: FactoryList | undefined;
  details?: FactoryDetails | undefined;
  awaiting?: AwaitingTasks | undefined;
  pipelines?: Pipelines | undefined;
  isConnected?: boolean;
  requests?: Partial<OfficeRequests>;
  files?: Record<string, unknown>;
  language?: string;
};

const noAnswer = async () => ({ outcome: "noAnswer" as const });
const silentRequests: OfficeRequests = {
  addPlace: noAnswer,
  removePlace: noAnswer,
  openFolder: noAnswer,
  showFactory: () => undefined,
  chooseClone: noAnswer,
  choosePath: noAnswer,
  hide: noAnswer,
  reveal: noAnswer,
  setCheckInterval: noAnswer,
  refreshAwaiting: noAnswer,
};

/** На часах человека 14:05 пятнадцатого января. */
const clock: Clock = {
  now: () => Temporal.Instant.from("2026-01-15T09:05:00Z"),
  timeZone: () => "Asia/Yekaterinburg",
};

/** Показывает страницу с одной фабрикой `bakery`, если тест не назвал другого. */
export function showOffice(shown: Shown = {}) {
  const { files = localeFiles, language = "ru" } = shown;
  const texts = prepareTexts(files, { chosen: language, preferred: [] });
  const page = (changed: Shown) => {
    const {
      isConnected = true,
      requests,
      details,
      awaiting,
      pipelines,
      ...rest
    } = { ...shown, ...changed };
    const list = "list" in rest ? rest.list : factoryList([factory("bakery")]);
    return (
      <Office
        texts={texts}
        connectionStatus={<p>Состояние связи</p>}
        news={list && { list, details, awaiting, pipelines, isConnected, receivedAt: clock.now() }}
        clock={clock}
        requests={{ ...silentRequests, ...requests }}
      />
    );
  };
  const { rerender } = render(page({}));
  return {
    user: userEvent.setup(),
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

type Known = { factory?: Factory; report?: StatusReport; executable?: Partial<FactoryExecutable> };

/** Сведения о работающих фабриках, у которых всё на месте, кроме названного. */
export const factoryDetails = (
  known: Known[],
  brokenExecutablesFile: string | null = null,
): FactoryDetails => ({
  factories: known.map(({ factory: about = factory("bakery"), report, executable }) => ({
    factory: about,
    report: report ?? { status: "running" },
    executable: { ...usualExecutable, ...executable },
  })),
  brokenExecutablesFile,
});

/** Известно, что ждёт столько задач. Сведения получены в 14:05 по часам человека. */
export function knownTasks(count: number): Extract<AwaitingKnowledge, { state: "known" }> {
  const tasks = Array.from({ length: count }, (_, index) => ({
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
