import type {
  DocumentsKnowledge,
  ReadDocuments,
  TaskDocuments,
} from "../../src/observation/documents-contract.ts";
import type {
  RecordedAttempt,
  RecordedCheck,
  StopReport,
  TaskRecord,
} from "../../src/workshop/task-record.ts";
import { factory } from "./factory-lists.ts";
import { awaitingOf } from "./show-office.tsx";

const bakery = factory("bakery");
const taskId = "github:anna/bakery#170";

/** Сведения о документах задачи 170 фабрики `bakery`. */
export const aboutDocuments = (knowledge: DocumentsKnowledge, about = taskId): TaskDocuments => [
  { factory: bakery, taskId: about, knowledge },
];

/** Попытка, в которой тест назвал только важное для него. */
export const recordedAttempt = (changed: Partial<RecordedAttempt> = {}): RecordedAttempt => ({
  stage: "specify",
  attempt: 0,
  result: "passed",
  startedAt: null,
  checks: [],
  ...changed,
});

export const recordedCheck = (changed: Partial<RecordedCheck> = {}): RecordedCheck => ({
  name: "command:npm test",
  outcome: "passed",
  outcomeWord: "pass",
  reason: null,
  details: null,
  findings: [],
  ...changed,
});

type Written = Partial<ReadDocuments> & {
  record?: Partial<TaskRecord>;
  list?: RecordedAttempt[];
  isPartial?: boolean;
};

/** Документы задачи 170 прочитаны. Всё, чего тест не назвал, пусто. */
export function readDocuments(written: Written = {}) {
  const { record, list = [], isPartial = false, ...changed } = written;
  const task: TaskRecord = {
    taskId,
    title: "Добавить выгрузку",
    body: "",
    decisions: [],
    outcome: null,
    ...record,
  };
  return aboutDocuments({
    state: "known",
    documents: {
      origin: "own",
      committedAt: "2026-01-15T05:17:18Z",
      task: { state: "known", record: task },
      attempts: { state: "known", list, isPartial },
      runs: { state: "known", list: [] },
      ...changed,
    },
  });
}

/** Документы задачи, которую фабрика остановила с этим отчётом. */
export const stoppedWith = (report: StopReport) =>
  readDocuments({ record: { outcome: { kind: "stopped", report } } });

/** Задача 170 ждёт человека, и это знает трекер. */
export const awaiting170 = awaitingOf({
  state: "known",
  list: {
    tasks: [{ taskId, taskNumber: "170", title: "Починить тест", stopReason: "escalation" }],
    mayBeIncomplete: false,
  },
  receivedAt: "2026-01-15T09:05:00Z",
});
