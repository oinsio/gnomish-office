import { z } from "zod";
import type { ValueOf } from "../shared/named-values.ts";
import { type AwaitingTask, StopReason } from "../workshop/awaiting-task.ts";
import { FactoryStatus } from "../workshop/factory-status.ts";
import { CheckKeeper } from "../workshop/pipeline.ts";
import { CheckerActivity, StageProgress, type StageWork } from "../workshop/stage-progress.ts";
import type { FollowedTask } from "../workshop/task-in-progress.ts";
import { CheckOutcome, ConsultVerdict } from "../workshop/task-observation.ts";

export { FactoryStatus };

export const factorySchema = z.object({
  home: z.string(),
  project: z.string(),
  instanceName: z.string(),
});
export type Factory = z.infer<typeof factorySchema>;

/** Имя экземпляра, которое фабрика получает, если человек не выбрал другое. */
export const defaultInstanceName = "default";

/** Фабрику отличают от других папка фабрик, проект и имя экземпляра вместе. */
export const factoryKey = ({ home, project, instanceName }: Factory) =>
  JSON.stringify([home, project, instanceName]);

export const isSameFactory = (first: Factory, second: Factory) =>
  factoryKey(first) === factoryKey(second);

export const neverStartedProjectSchema = z.object({ home: z.string(), project: z.string() });
export type NeverStartedProject = z.infer<typeof neverStartedProjectSchema>;

/** Что можно скрыть: одну фабрику или незапускавшийся проект целиком. */
export const HiddenKind = { factory: "factory", project: "project" } as const;

export const hiddenRecordSchema = z.discriminatedUnion("kind", [
  factorySchema.extend({ kind: z.literal(HiddenKind.factory) }),
  neverStartedProjectSchema.extend({ kind: z.literal(HiddenKind.project) }),
]);
export type HiddenRecord = z.infer<typeof hiddenRecordSchema>;

/** Отличает запись от остальных. Фабрика и проект с одним именем это разные записи. */
export const hiddenRecordKey = (record: HiddenRecord) =>
  record.kind === HiddenKind.factory
    ? factoryKey(record)
    : JSON.stringify([record.home, record.project]);

/** Скрывает ли запись эту фабрику. Скрытый проект скрывает и все свои фабрики. */
export const hidesFactory = (record: HiddenRecord, factory: Factory) =>
  record.kind === HiddenKind.factory
    ? isSameFactory(record, factory)
    : record.home === factory.home && record.project === factory.project;

/** Можно ли прочитать место поиска, а если нельзя, то почему. */
export const Availability = {
  available: "available",
  notFound: "notFound",
  noAccess: "noAccess",
  notResponding: "notResponding",
  unreadable: "unreadable",
} as const;
export type Availability = ValueOf<typeof Availability>;

const searchPlaceSchema = z.object({
  home: z.string(),
  isDefault: z.boolean(),
  availability: z.enum(Availability),
  /** Папки внутри доступного места, которые не удалось прочитать. */
  unreadableFolders: z.array(z.string()),
});
export type SearchPlace = z.infer<typeof searchPlaceSchema>;

/** Всё, что «Наблюдение» нашло на компьютере. */
export const factoryListSchema = z.object({
  factories: z.array(factorySchema),
  neverStartedProjects: z.array(neverStartedProjectSchema),
  searchPlaces: z.array(searchPlaceSchema),
  /** Путь к испорченному файлу с местами поиска. */
  brokenPlacesFile: z.string().nullable(),
  /** Что человек скрыл. Среди фабрик и проектов выше этого нет. */
  hidden: z.array(hiddenRecordSchema),
  /** Путь к испорченному файлу со скрытым. */
  brokenHiddenFile: z.string().nullable(),
});
export type FactoryList = z.infer<typeof factoryListSchema>;

/** Почему место нельзя добавить или убрать. */
export const PlaceRefusal = {
  incompletePath: "incompletePath",
  notFound: "notFound",
  notAFolder: "notAFolder",
  noAccess: "noAccess",
  notResponding: "notResponding",
  noProjects: "noProjects",
  alreadyAdded: "alreadyAdded",
  defaultPlace: "defaultPlace",
} as const;
export type PlaceRefusal = ValueOf<typeof PlaceRefusal>;

/** Чем кончилась просьба добавить или убрать место поиска. */
export const PlaceOutcome = {
  changed: "changed",
  refused: "refused",
  notSaved: "notSaved",
  fileBroken: "fileBroken",
} as const;

export const placeChangeSchema = z.discriminatedUnion("outcome", [
  z.object({ outcome: z.literal(PlaceOutcome.changed) }),
  z.object({ outcome: z.literal(PlaceOutcome.refused), reason: z.enum(PlaceRefusal) }),
  z.object({ outcome: z.literal(PlaceOutcome.notSaved), file: z.string() }),
  z.object({ outcome: z.literal(PlaceOutcome.fileBroken), file: z.string() }),
]);
export type PlaceChange = z.infer<typeof placeChangeSchema>;

/** Почему папку нельзя открыть в выборе папки. */
export const FolderRefusal = {
  notFound: "notFound",
  notAFolder: "notAFolder",
  noAccess: "noAccess",
  notResponding: "notResponding",
  secrets: "secrets",
} as const;
export type FolderRefusal = ValueOf<typeof FolderRefusal>;

export const FolderOutcome = { opened: "opened", refused: "refused" } as const;

const openedFolderSchema = z.object({
  outcome: z.literal(FolderOutcome.opened),
  path: z.string(),
  parent: z.string().nullable(),
  folders: z.array(z.object({ name: z.string(), path: z.string() })),
});
export type OpenedFolder = z.infer<typeof openedFolderSchema>;

/** Содержимое папки, которую человек открыл в выборе папки. */
export const folderViewSchema = z.discriminatedUnion("outcome", [
  openedFolderSchema,
  z.object({ outcome: z.literal(FolderOutcome.refused), reason: z.enum(FolderRefusal) }),
]);
export type FolderView = z.infer<typeof folderViewSchema>;

/** Почему состояние фабрики неизвестно. */
export const SnapshotGap = {
  noSnapshot: "noSnapshot",
  unreadable: "unreadable",
  unfamiliarFormat: "unfamiliarFormat",
  unfamiliarStatus: "unfamiliarStatus",
} as const;

export const unknown = "unknown";

const unknownStatusSchema = z.discriminatedUnion("reason", [
  z.object({ status: z.literal(unknown), reason: z.literal(SnapshotGap.noSnapshot) }),
  z.object({ status: z.literal(unknown), reason: z.literal(SnapshotGap.unreadable) }),
  z.object({
    status: z.literal(unknown),
    reason: z.literal(SnapshotGap.unfamiliarFormat),
    /** `null`, если снимок не назвал номер формата. */
    version: z.string().nullable(),
  }),
  z.object({
    status: z.literal(unknown),
    reason: z.literal(SnapshotGap.unfamiliarStatus),
    word: z.string(),
  }),
]);
export type UnknownStatus = z.infer<typeof unknownStatusSchema>;

const activeStatusSchema = z.object({
  status: z.enum([FactoryStatus.running, FactoryStatus.draining, FactoryStatus.stopping]),
});

/** Время последнего снимка есть только у фабрики, которая его больше не обновляет. */
const silentStatusSchema = z.object({
  status: z.enum([FactoryStatus.stopped, FactoryStatus.unresponsive]),
  writtenAt: z.iso.datetime(),
});

const statusReportSchema = z.union([activeStatusSchema, silentStatusSchema, unknownStatusSchema]);
export type StatusReport = z.infer<typeof statusReportSchema>;

/** Что лежит по пути к исполняемому файлу фабрики. */
export const ExecutablePresence = {
  found: "found",
  missing: "missing",
  notRunnable: "notRunnable",
} as const;
export type ExecutablePresence = ValueOf<typeof ExecutablePresence>;

const factoryExecutableSchema = z.object({
  /** Клоны, зарегистрированные у проекта. */
  clones: z.array(z.string()),
  /** `null`, если клон не выбран. */
  clone: z.string().nullable(),
  /** Путь, который действует сейчас, так, как его указал человек. */
  path: z.string(),
  /** Где лежит файл на диске. Без клона место неизвестно, если путь указан от клона. */
  location: z.object({ path: z.string(), presence: z.enum(ExecutablePresence) }).nullable(),
});
export type FactoryExecutable = z.infer<typeof factoryExecutableSchema>;

// Requirement: observation/factory-log / Слова агентов остаются в приложении
/** Ход этапа. Свободного текста здесь быть не должно, поэтому все поля берутся из списков. */
export const stageWorkSchema = z.object({
  attempt: z.number(),
  progress: z.enum(StageProgress),
  checkers: z
    .array(z.object({ keeper: z.enum(CheckKeeper), activity: z.enum(CheckerActivity) }))
    .readonly(),
  lastOutcome: z.enum(CheckOutcome).exclude([CheckOutcome.unknown]).nullable(),
  finishedChecks: z
    .array(
      z.object({
        attempt: z.number(),
        keeper: z.enum(CheckKeeper).nullable(),
        outcome: z.enum(CheckOutcome),
      }),
    )
    .readonly(),
  verdicts: z.array(z.enum(ConsultVerdict)).readonly(),
}) satisfies z.ZodType<StageWork>;

const taskInProgressSchema = z.object({
  taskId: z.string(),
  taskNumber: z.string(),
  stage: z.string(),
  attempt: z.number(),
  work: stageWorkSchema.nullable(),
}) satisfies z.ZodType<FollowedTask>;

/** Задача, которую фабрика передала человеку. Момент в сообщении записан строкой. */
const handedTaskSchema = z.object({
  taskId: z.string(),
  taskNumber: z.string(),
  /** `null`, если журнал не назвал этап. */
  stage: z.string().nullable(),
  stopReason: z.enum(StopReason).nullable(),
  handedAt: z.iso.datetime(),
});

/** Состояние, задачи, клон и исполняемый файл каждой фабрики. */
export const factoryDetailsSchema = z.object({
  factories: z.array(
    z.object({
      factory: factorySchema,
      report: statusReportSchema,
      /** `null`, если неизвестно, какие задачи фабрика ведёт. */
      tasksInProgress: z.array(taskInProgressSchema).readonly().nullable(),
      /** Число мест для задач. `null`, если оно неизвестно. */
      slotCount: z.number().nullable(),
      handedTasks: z.array(handedTaskSchema),
      executable: factoryExecutableSchema,
    }),
  ),
  /** Путь к испорченному файлу с клонами и исполняемыми файлами. */
  brokenExecutablesFile: z.string().nullable(),
  /** С какого момента работает приложение. */
  observedSince: z.iso.datetime(),
});
export type FactoryDetails = z.infer<typeof factoryDetailsSchema>;

/** Почему задачи в ожидании узнать не удалось. */
export const AskingTrouble = {
  noClones: "noClones",
  cloneNotChosen: "cloneNotChosen",
  executableMissing: "executableMissing",
  executableNotRunnable: "executableNotRunnable",
  failed: "failed",
  silent: "silent",
  unfamiliarFormat: "unfamiliarFormat",
  unclear: "unclear",
} as const;

const troubleSchema = z.discriminatedUnion("reason", [
  z.object({ reason: z.literal(AskingTrouble.noClones) }),
  z.object({ reason: z.literal(AskingTrouble.cloneNotChosen) }),
  z.object({ reason: z.literal(AskingTrouble.executableMissing), path: z.string() }),
  z.object({ reason: z.literal(AskingTrouble.executableNotRunnable), path: z.string() }),
  z.object({ reason: z.literal(AskingTrouble.failed), message: z.string() }),
  z.object({ reason: z.literal(AskingTrouble.silent) }),
  z.object({ reason: z.literal(AskingTrouble.unfamiliarFormat), version: z.string() }),
  z.object({ reason: z.literal(AskingTrouble.unclear) }),
]);
export type AskingTrouble = z.infer<typeof troubleSchema>;

const awaitingTaskSchema = z.object({
  taskId: z.string(),
  taskNumber: z.string(),
  title: z.string(),
  stopReason: z.enum(StopReason).nullable(),
}) satisfies z.ZodType<AwaitingTask>;

const awaitingListSchema = z.object({
  tasks: z.array(awaitingTaskSchema),
  /** Исполняемый файл называет ограниченное число задач, и список мог в него упереться. */
  mayBeIncomplete: z.boolean(),
});
export type AwaitingList = z.infer<typeof awaitingListSchema>;

/** Что приложение знает о задачах в ожидании. */
export const Knowledge = {
  notYet: "notYet",
  known: "known",
  outdated: "outdated",
  unknown,
} as const;

const receivedListSchema = z.object({ list: awaitingListSchema, receivedAt: z.iso.datetime() });

const awaitingKnowledgeSchema = z.discriminatedUnion("state", [
  z.object({ state: z.literal(Knowledge.notYet) }),
  receivedListSchema.extend({ state: z.literal(Knowledge.known) }),
  receivedListSchema.extend({ state: z.literal(Knowledge.outdated), trouble: troubleSchema }),
  z.object({ state: z.literal(Knowledge.unknown), trouble: troubleSchema }),
]);
export type AwaitingKnowledge = z.infer<typeof awaitingKnowledgeSchema>;

/** Что известно о задачах в ожидании каждой фабрики и спрашивает ли о них приложение сейчас. */
export const awaitingTasksSchema = z.array(
  z.object({
    factory: factorySchema,
    knowledge: awaitingKnowledgeSchema,
    isAsking: z.boolean(),
  }),
);
export type AwaitingTasks = z.infer<typeof awaitingTasksSchema>;

/** Почему клон или путь к исполняемому файлу нельзя поменять. */
export const ExecutableRefusal = {
  unknownFactory: "unknownFactory",
  foreignClone: "foreignClone",
} as const;
export type ExecutableRefusal = ValueOf<typeof ExecutableRefusal>;

/** Чем кончилась просьба поменять клон или путь к исполняемому файлу. */
export const ExecutableOutcome = {
  changed: "changed",
  refused: "refused",
  notSaved: "notSaved",
  fileBroken: "fileBroken",
} as const;

export const executableChangeSchema = z.discriminatedUnion("outcome", [
  z.object({ outcome: z.literal(ExecutableOutcome.changed) }),
  z.object({ outcome: z.literal(ExecutableOutcome.refused), reason: z.enum(ExecutableRefusal) }),
  z.object({ outcome: z.literal(ExecutableOutcome.notSaved), file: z.string() }),
  z.object({ outcome: z.literal(ExecutableOutcome.fileBroken), file: z.string() }),
]);
export type ExecutableChange = z.infer<typeof executableChangeSchema>;

/** Чем кончилась просьба обновить задачи в ожидании. */
export const RefreshOutcome = { asked: "asked", refused: "refused" } as const;

export const refreshAnswerSchema = z.object({ outcome: z.enum(RefreshOutcome) });
export type RefreshAnswer = z.infer<typeof refreshAnswerSchema>;
