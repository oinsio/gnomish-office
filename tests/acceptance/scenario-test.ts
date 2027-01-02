import { join } from "node:path";
import { test as base, createBdd, defineParameterType } from "playwright-bdd";
import type { ModelInventory } from "../../models/build/inventory/inventory.ts";
import type { ModelData } from "../../models/build/inventory/model-document.ts";
import type { OpenedModel } from "../fixtures/opened-model.ts";
import "./task-document-values.ts";
import { type CheckedProject, createCheckedProject } from "../fixtures/checked-project.ts";
import { offerEmptyScene } from "../fixtures/empty-scene.ts";
import { drawRarely, leaveCanvasEmpty } from "../fixtures/rare-frames.ts";
import { createTrialModels, type TrialModels } from "../fixtures/trial-models.ts";
import { type Application, createApplication } from "./application.ts";
import { type BuiltBefore, createBuiltBefore } from "./built-before.ts";
import { createDevice, type Device } from "./device.ts";
import { createFactoryFacts, type FactoryFacts } from "./factory-facts.ts";
import { createFactoryFiles, type FactoryFiles } from "./factory-files.ts";
import { createFactoryLogs, type FactoryLogs } from "./factory-logs.ts";
import { createHallPoints, type HallPoints } from "./hall-points.ts";
import { createHumanComputer, type HumanComputer } from "./human-computer.ts";
import { createJournalTimes, type JournalTimes } from "./journal-times.ts";
import { createLawFacts, type LawFacts } from "./law-facts.ts";
import { createLawTimeline, type LawTimeline } from "./law-timeline.ts";
import { createLedgers, type Ledgers } from "./ledgers.ts";
import { changeFile, createLinkedProject, type LinkedProject } from "./linked-project.ts";
import { createLocaleChecks, type LocaleChecks } from "./locale-checks.ts";
import { createPipelineFacts, type PipelineFacts } from "./pipeline-facts.ts";
import { createProjectPipelines, type ProjectPipelines } from "./project-pipelines.ts";
import { textsIn } from "./quoted-texts.ts";
import { type ReceivedMessages, recordMessages } from "./received-messages.ts";
import { createSavedChoices, type SavedChoices } from "./saved-choices.ts";
import {
  createSharedInstructionsFacts,
  type SharedInstructionsFacts,
} from "./shared-instructions-facts.ts";
import { createSite, type Site } from "./site.ts";
import { createSnapshots, type Snapshots } from "./snapshots.ts";
import { createStageWindow, type StageWindow } from "./stage-window.ts";
import { createTaskBranches, type TaskBranches } from "./task-branches.ts";
import { createTaskCard, type TaskCard } from "./task-card.ts";
import { createTaskDocumentsFacts, type TaskDocumentsFacts } from "./task-documents-facts.ts";
import { createTaskLawFacts, type TaskLawFacts } from "./task-law-facts.ts";
import { createWorkshopPage, type WorkshopPage } from "./workshop-page.ts";

type World = {
  /** Какую сцену получит страница при входе в цех: настоящую или пустую. */
  scene: { isReal: boolean };
  computer: HumanComputer;
  snapshots: Snapshots;
  /** Журналы, в которые фабрики дописывают, что произошло с задачами. */
  ledgers: Ledgers;
  /** Текстовые журналы фабрик. */
  factoryLogs: FactoryLogs;
  /** Время записей в обоих журналах. */
  journalTimes: JournalTimes;
  /** Клоны, исполняемые файлы и трекеры проектов. */
  factoryFiles: FactoryFiles;
  /** Хранилища Git в клонах проектов и конвейеры в них. */
  projectPipelines: ProjectPipelines;
  /** Ветки задач с документами в этих хранилищах. */
  taskBranches: TaskBranches;
  lawTimeline: LawTimeline;
  taskLawFacts: TaskLawFacts;
  application: Application;
  /** Что приложение узнаёт из документов открытой задачи. */
  taskDocuments: TaskDocumentsFacts;
  /** Что приложение сообщает о задачах фабрик. */
  factoryFacts: FactoryFacts;
  /** Что приложение сообщает о конвейерах фабрик. */
  pipelineFacts: PipelineFacts;
  /** Тексты закона, которые приложение прислало странице. */
  lawFacts: LawFacts;
  site: Site;
  /** То же приложение во втором окне браузера. */
  secondSite: Site;
  /** Часы, место, режим и видеокарта устройства, на котором открыт браузер. */
  device: Device;
  savedChoices: SavedChoices;
  /** Всё, что страница отправила за время сценария: адреса и содержимое. */
  sentRequests: { all: () => string[] };
  /** Всё, что приложение прислало странице за время сценария. */
  receivedMessages: ReceivedMessages;
  workshopPage: WorkshopPage;
  taskCard: TaskCard;
  stageWindow: StageWindow;
  /** Общие инструкции, которые приложение прислало открытой вкладке. */
  sharedFacts: SharedInstructionsFacts;
  /** Где на экране стоят кубы и лежат подписи открытого цеха. */
  hallPoints: HallPoints;
  localeChecks: LocaleChecks;
  /** Проверки перед коммитом той копии проекта, о которой говорит сценарий. */
  commitChecks: { run: () => LastCheck };
  /** Пробная папка моделей. Лежит в проекте, который проверяет агент. */
  trialModels: TrialModels;
  builtBefore: BuiltBefore;
  /** Модель до сжатия и после, её размеры и то, что увидела в ней библиотека цеха. */
  packing: {
    before?: ModelData;
    after?: ModelData;
    sizes?: { packed: number; raw: number };
    opened?: OpenedModel;
  };
  /** Опись, которую агент прочитал по просьбе сценария. */
  readInventory: { models?: ModelInventory };
  /** Фабрики, которые сценарий уже назвал найденными. */
  namedFactories: Set<string>;
  /** Окрас в очереди котят, на который человек сейчас смотрит. */
  watchedCoat: { name: string };
  /** Проект, в котором агент запускает проверку связей. */
  linkedProject: LinkedProject;
  /** Проект, в котором агент запускает проверку перед коммитом и полную проверку. */
  checkedProject: CheckedProject;
  /** Чем кончилась последняя проверка, какой бы она ни была. */
  lastCheck: LastCheck;
  githubChecks: GithubChecks;
};

type LastCheck = { exitCode: number | null; output: string };

type GithubChecks = {
  text: string;
  settings?: {
    on: unknown;
    jobs: Record<string, { if?: string; steps: { run?: string; with?: unknown }[] }>;
  };
};

export type NamedPassport = { role: string; set: string };

/** Задача и её этап в журналах фабрики. */
export type WorkAtStage = { taskId: string; stage: string };

/** Проверка, её задача и этап. Проверка названа так, как её знает фабрика, или номером. */
export type CheckedWork = WorkAtStage & { check: string };

export type ModelLicense = { license: string; origin: { name: string; license: string } };

export type ModelContents = { parts: string[]; motion: string; material: string };

export type NamedStage = { stage: string; project: string };

/** Возможности сцены проверяются на настоящей сцене. Второй в пути к тесту стоит его возможность. */
const describesScene = ([, capability = ""]: string[]) => capability.startsWith("scene/");

export const test = base.extend<World>({
  // biome-ignore lint/correctness/noEmptyPattern: Playwright требует разобрать первый параметр
  scene: async ({}, use, { titlePath }) => use({ isReal: describesScene(titlePath) }),
  context: async ({ context, scene }, use) => {
    await drawRarely(context);
    await leaveCanvasEmpty(context);
    await offerEmptyScene(context, () => scene.isReal);
    await use(context);
  },
  // biome-ignore lint/correctness/noEmptyPattern: Playwright требует разобрать первый параметр
  computer: async ({}, use) => {
    const computer = createHumanComputer();
    await use(computer);
    computer.remove();
  },
  snapshots: async ({ computer }, use) => {
    const snapshots = createSnapshots(computer);
    await use(snapshots);
    snapshots.stopAll();
  },
  // biome-ignore lint/correctness/noEmptyPattern: Playwright требует разобрать первый параметр
  journalTimes: async ({}, use) => use(createJournalTimes()),
  ledgers: async ({ computer, journalTimes }, use) => use(createLedgers(computer, journalTimes)),
  factoryLogs: async ({ computer, journalTimes }, use) =>
    use(createFactoryLogs(computer, journalTimes)),
  factoryFiles: async ({ computer }, use) => {
    const files = createFactoryFiles(computer);
    await use(files);
    files.stopRuns();
  },
  taskBranches: async ({ computer, projectPipelines }, use) =>
    use(createTaskBranches(computer, projectPipelines)),
  lawTimeline: async ({ computer, snapshots, projectPipelines, taskBranches }, use) =>
    use(createLawTimeline(computer, snapshots, projectPipelines, taskBranches)),
  taskLawFacts: async ({ application }, use) => use(createTaskLawFacts(application)),
  taskDocuments: async ({ application }, use) => use(createTaskDocumentsFacts(application)),
  projectPipelines: async ({ computer, factoryFiles }, use) =>
    use(createProjectPipelines(computer, factoryFiles)),
  // Приложение закрывается раньше, чем убирают файлы фабрик, иначе оно запустило бы их снова.
  application: async ({ computer, factoryFiles: _files }, use) => {
    const application = await createApplication(computer);
    await use(application);
    await application.leave();
  },
  site: async ({ page, application }, use) => use(createSite(page, application)),
  factoryFacts: async ({ application }, use) => use(createFactoryFacts(application)),
  pipelineFacts: async ({ application }, use) => use(createPipelineFacts(application)),
  lawFacts: async ({ pipelineFacts, receivedMessages }, use) =>
    use(createLawFacts(receivedMessages, pipelineFacts)),
  secondSite: async ({ application, context }, use) =>
    use(createSite(await context.newPage(), application)),
  device: async ({ page }, use) => use(await createDevice(page)),
  savedChoices: async ({ page, application }, use) => use(createSavedChoices(page, application)),
  sentRequests: async ({ page }, use) => {
    const sent: string[] = [];
    page.on("request", (request) => sent.push(`${request.url()} ${request.postData() ?? ""}`));
    await use({ all: () => sent });
  },
  receivedMessages: async ({ page }, use) => use(await recordMessages(page)),
  workshopPage: async ({ site, savedChoices, application, page }, use) =>
    use(createWorkshopPage(page, { site, savedChoices, application })),
  taskCard: async ({ page }, use) => use(createTaskCard(page)),
  stageWindow: async ({ page }, use) => use(createStageWindow(page)),
  sharedFacts: async ({ page }, use) => use(createSharedInstructionsFacts(page)),
  // Сценарий, который щёлкает по залу, ждёт ответа от сцены, поэтому пустая ему не годится.
  hallPoints: async ({ page, application, pipelineFacts, scene }, use) => {
    scene.isReal = true;
    await use(createHallPoints(page, application, pipelineFacts));
  },
  localeChecks: async ({ application }, use) => use(createLocaleChecks(application.changes)),
  commitChecks: async ({ localeChecks }, use) => use({ run: localeChecks.run }),
  trialModels: async ({ checkedProject }, use) =>
    use(createTrialModels(join(checkedProject.root, "models"))),
  builtBefore: async ({ trialModels }, use) => use(createBuiltBefore(trialModels)),
  // biome-ignore lint/correctness/noEmptyPattern: Playwright требует разобрать первый параметр
  packing: async ({}, use) => use({}),
  // biome-ignore lint/correctness/noEmptyPattern: Playwright требует разобрать первый параметр
  readInventory: async ({}, use) => use({}),
  // biome-ignore lint/correctness/noEmptyPattern: Playwright требует разобрать первый параметр
  namedFactories: async ({}, use) => use(new Set()),
  // biome-ignore lint/correctness/noEmptyPattern: Playwright требует разобрать первый параметр
  watchedCoat: async ({}, use) => use({ name: "" }),
  // biome-ignore lint/correctness/noEmptyPattern: Playwright требует разобрать первый параметр
  linkedProject: async ({}, use) => {
    const project = createLinkedProject();
    await use(project);
    project.remove();
  },
  // biome-ignore lint/correctness/noEmptyPattern: Playwright требует разобрать первый параметр
  checkedProject: async ({}, use) => {
    const project = createCheckedProject();
    await use(project);
    project.destroy();
  },
  // biome-ignore lint/correctness/noEmptyPattern: Playwright требует разобрать первый параметр
  lastCheck: async ({}, use) => use({ exitCode: null, output: "" }),
  // biome-ignore lint/correctness/noEmptyPattern: Playwright требует разобрать первый параметр
  githubChecks: async ({}, use) => use({ text: "" }),
});

/** Значение в обратных кавычках: имя фабрики, введённый текст, путь, клавиша. */
defineParameterType({
  name: "value",
  regexp: /`[^`]*`/,
  transformer: (text: string) => text.slice(1, -1),
});

const quotedValue = /`([^`]*)`/g;

/** Значения в обратных кавычках по порядку, уже без кавычек. */
export const valuesIn = (text: string) =>
  [...text.matchAll(quotedValue)].map(([, value = ""]) => value);

/** Одно или несколько значений: `bakery`, `gnomish-factory` и `weather`. */
defineParameterType({
  name: "values",
  regexp: /`[^`]*`(?:, `[^`]*`)*(?: и `[^`]*`)?/,
  transformer: valuesIn,
});

/** Текст, который видит человек. */
defineParameterType({ name: "text", regexp: /«([^»]*)»/, transformer: (text: string) => text });

/** Сообщение программы. Внутри него могут стоять свои «ёлочки». */
defineParameterType({ name: "message", regexp: /«(.*)»/, transformer: (text: string) => text });

/** Тексты, которые человек видит по порядку: «Утро», «День» и «Вечер». */
defineParameterType({
  name: "texts",
  regexp: /«[^»]*»(?:, «[^»]*»)*(?: и «[^»]*»)?/,
  transformer: textsIn,
});

/** Документ изменения: `tasks.md` изменения `add-bell`. Шаг получает путь к нему. */
defineParameterType({
  name: "document",
  regexp: /`([^`]*)` изменения `([^`]*)`/,
  transformer: (file: string, change: string) => changeFile(change, file),
});

/** Задача: `github:anna/bakery#155` «Починить нестабильный тест». */
defineParameterType({
  name: "task",
  regexp: /`([^`]*)` «([^»]*)»/,
  transformer: (id: string, title: string) => ({ id, title }),
});

/** Номер задачи и её этап: `155` на этапе `implement`. */
defineParameterType({
  name: "numberAtStage",
  regexp: /`([^`]*)` на этапе `([^`]*)`/,
  transformer: (taskNumber: string, stage: string) => ({ taskNumber, stage }),
});

/** Задача фабрики и её этап: `github:anna/bakery#155` на этапе `implement`. */
defineParameterType({
  name: "workAtStage",
  regexp: /`([^`]*)` на этапе `([^`]*)`/,
  transformer: (taskId: string, stage: string) => ({ taskId, stage }),
});

/** Проверка задачи: `command:npm test` задачи `github:anna/bakery#155` на этапе `implement`. */
defineParameterType({
  name: "checkedWork",
  regexp: /`([^`]*)` задачи `([^`]*)` на этапе `([^`]*)`/,
  transformer: (check: string, taskId: string, stage: string) => ({ check, taskId, stage }),
});

/** Передача в журнале: `github:anna/bakery#155` на этапе `implement` с причиной `escalation`. */
defineParameterType({
  name: "handing",
  regexp: /`([^`]*)` на этапе `([^`]*)` с причиной `([^`]*)`/,
  transformer: (taskId: string, stage: string, reason: string) => ({ taskId, stage, reason }),
});

const stopReasons: Record<string, string> = {
  эскалация: "escalation",
  сбой: "infra",
  "контрольная точка": "checkpoint",
};

/** Переданная задача глазами страницы: `155` на этапе `implement` с причиной «эскалация». */
defineParameterType({
  name: "handedTask",
  regexp: /`([^`]*)` на этапе `([^`]*)` с причиной «([^»]*)»/,
  transformer: (taskNumber: string, stage: string, reason: string) => ({
    taskNumber,
    stage,
    stopReason: stopReasons[reason] ?? `незнакомая причина «${reason}»`,
  }),
});

/** Паспорт модели: `работник` набора `gnomes`. */
defineParameterType({
  name: "passport",
  regexp: /`([^`]*)` набора `([^`]*)`/,
  transformer: (role: string, set: string) => ({ role, set }),
});

/** Часть и группа сменных частей: `Gnome_Hand-wave-l`, которой нет в группе `левая ладонь`. */
defineParameterType({
  name: "strangePart",
  regexp: /`([^`]*)`, которой нет в группе `([^`]*)`/,
  transformer: (part: string, group: string) => ({ part, group }),
});

/** Лицензии модели: `own`, источник движений «Woodland Kit» и его лицензию `CC0-1.0`. */
defineParameterType({
  name: "modelLicense",
  regexp: /`([^`]*)`, источник движений «([^»]*)» и его лицензию `([^`]*)`/,
  transformer: (license: string, name: string, originLicense: string) => ({
    license,
    origin: { name, license: originLicense },
  }),
});

/** Что называет описание модели: части `Stone` и `Chip`, движение `Roll` и картинку `Stone:color`. */
defineParameterType({
  name: "modelContents",
  regexp: /части ((?:`[^`]*`(?:, | и )?)+), движение `([^`]*)` и картинку `([^`:]*):color`/,
  transformer: (parts: string, motion: string, material: string) => ({
    parts: valuesIn(parts),
    motion,
    material,
  }),
});

/** Этап в файлах проекта: `implement` проекта `bakery`. */
defineParameterType({
  name: "projectStage",
  regexp: /`([^`]*)` проекта `([^`]*)`/,
  transformer: (stage: string, project: string) => ({ stage, project }),
});

/** Этап в конвейере фабрики: `implement` фабрики `bakery`. */
defineParameterType({
  name: "factoryStage",
  regexp: /`([^`]*)` фабрики `([^`]*)`/,
  transformer: (stage: string, project: string) => ({ stage, project }),
});

/** Состояние в снимке и промежуток между записями: `running` и промежутком 120 секунд. */
defineParameterType({
  name: "pacedState",
  regexp: /`([^`]*)` и промежутком (\d+) секунда?/,
  transformer: (state: string, seconds: string) => ({ state, intervalSeconds: Number(seconds) }),
});

/** Срок в секундах. */
defineParameterType({
  name: "seconds",
  regexp: /(\d+) секунд[аыу]?/,
  transformer: (count: string) => Number(count) * 1000,
});

export const { Given, When, Then, Step } = createBdd(test);
