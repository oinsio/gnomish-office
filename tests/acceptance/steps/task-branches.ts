import { readFileSync } from "node:fs";
import { writtenCheck } from "../../fixtures/written-documents.ts";
import { Given, When } from "../scenario-test.ts";
import type { TaskBranches } from "../task-branches.ts";
import type {
  NamedAttempt,
  NamedCheckFailure,
  NamedDecision,
  NamedFinding,
  NamedOutcome,
  NamedVerdict,
} from "../task-document-values.ts";

Given(
  "в клоне {value} есть ветка {value} с документами задачи {value}",
  ({ projectPipelines, taskBranches }, clone: string, branch: string, taskId: string) => {
    projectPipelines.open(clone);
    taskBranches.addOwn(clone, taskId, branch);
  },
);

Given(
  "в клоне фабрики {value} есть ветка с документами задачи {value}",
  ({ projectPipelines, taskBranches }, project: string, taskId: string) =>
    taskBranches.addOwn(projectPipelines.cloneOf(project), taskId),
);

Given(
  "в клоне фабрики {value} есть ветка задачи {value} без документов задачи",
  ({ projectPipelines, taskBranches }, project: string, taskId: string) =>
    taskBranches.addWithoutDocuments(projectPipelines.cloneOf(project), taskId),
);

Given(
  "в клоне фабрики {value} есть копия ветки с сервера с документами задачи {value} под названием {text}",
  ({ projectPipelines, taskBranches }, project: string, taskId: string, title: string) =>
    taskBranches.addServerCopy(projectPipelines.cloneOf(project), taskId, title),
);

Given("последний коммит этой копии сделан {value}", ({ taskBranches }, moment: string) =>
  taskBranches.dateLastCopy(moment),
);

/** Ветки нет, пока сценарий её не создал. Хранилище при этом должно быть, иначе отказ был бы другим. */
Given(
  "в клоне {value} нет ветки {value}",
  ({ projectPipelines }, clone: string, _branch: string) => {
    projectPipelines.open(clone);
  },
);

Given(
  "в клоне фабрики {value} нет ветки {value}",
  ({ projectPipelines }, project: string, _branch: string) => {
    projectPipelines.open(projectPipelines.cloneOf(project));
  },
);

/** Описание, у которого последний знак не похож на остальные. */
const textOfLength = (length: number) =>
  "слово "
    .repeat(length)
    .slice(0, length - 1)
    .concat("Я");

const changeTask = (branches: TaskBranches, taskNumber: string, changed: object) =>
  branches.change(taskNumber, ({ task }) => {
    Object.assign(task, changed);
  });

Given(
  "документ задачи {value} называет её {text}",
  ({ taskBranches }, taskNumber: string, title: string) =>
    changeTask(taskBranches, taskNumber, { title }),
);

Given(
  "документ задачи {value} хранит описание {text}",
  ({ taskBranches }, taskNumber: string, body: string) =>
    changeTask(taskBranches, taskNumber, { body }),
);

Given(
  "документ задачи {value} хранит описание длиной {value} знаков",
  ({ taskBranches }, taskNumber: string, length: string) =>
    changeTask(taskBranches, taskNumber, { body: textOfLength(Number(length)) }),
);

Given(
  "документ задачи {value} хранит описание из файла {value}",
  ({ taskBranches }, taskNumber: string, file: string) =>
    changeTask(taskBranches, taskNumber, { body: readFileSync(file, "utf8") }),
);

Given(
  "документ задачи {value} хранит решение {decision}",
  ({ taskBranches }, taskNumber: string, { text, author, stage }: NamedDecision) =>
    changeTask(taskBranches, taskNumber, { decisions: [{ body: text, author, stage, at: null }] }),
);

const stoppedWith = (report: object) => ({ outcome: { type: "escalated", report } });
const askedBy = (question: string, options: string[]) =>
  stoppedWith({ type: "decisionNeeded", question, options });

Given(
  "документ задачи {value} хранит остановку `decisionNeeded` с вопросом {text} и вариантами {texts}",
  ({ taskBranches }, taskNumber: string, question: string, options: string[]) =>
    changeTask(taskBranches, taskNumber, askedBy(question, options)),
);

Given(
  "в этой остановке записан ответ арбитра {value} с причиной {text}",
  ({ taskBranches }, type: string, reason: string) =>
    taskBranches.changeLast(({ task }) => {
      const { outcome } = task as ReturnType<typeof askedBy>;
      task.outcome = { ...outcome, report: { ...outcome.report, consults: [{ type, reason }] } };
    }),
);

Given(
  "документ задачи {value} хранит остановку `cannotVerify` на проверке {checkFailure}",
  ({ taskBranches }, taskNumber: string, failure: NamedCheckFailure) =>
    changeTask(taskBranches, taskNumber, stoppedWith({ type: "cannotVerify", ...failure })),
);

Given(
  "документ задачи {value} хранит остановку `cannotExecute` с причиной из строк {texts}",
  ({ taskBranches }, taskNumber: string, cause: string[]) => {
    const report = { type: "cannotExecute", cause: cause.join("\n"), denials: [] };
    changeTask(taskBranches, taskNumber, stoppedWith(report));
  },
);

Given(
  "в ветке задачи {value} записано {value} попыток на этапе {value}, каждая своей записью состояния",
  ({ taskBranches }, taskNumber: string, count: string, stage: string) =>
    taskBranches.setManyAttempts(taskNumber, stage, Number(count)),
);

/** То, без чего фабрика отчёт такого вида не записывает. */
const requiredDetails: Record<string, object> = {
  cannotVerify: { check: "command:npm test", details: null },
  cannotExecute: { denials: [] },
  aborted: { failedAt: "implement#0" },
};

Given(
  "документ задачи {value} хранит итог {outcome}",
  ({ taskBranches }, taskNumber: string, { written, field, value }: NamedOutcome) => {
    const [type = "", kind] = written.split("/");
    const details = {
      ...requiredDetails[kind ?? type],
      [field]: field === "limit" ? Number(value) : value,
    };
    changeTask(
      taskBranches,
      taskNumber,
      kind ? stoppedWith({ type: kind, ...details }) : { outcome: { type, ...details } },
    );
  },
);

Given("документ задачи {value} не хранит итога", ({ taskBranches }, taskNumber: string) =>
  changeTask(taskBranches, taskNumber, { outcome: null }),
);

Given(
  "документ состояния задачи {value} хранит {attempt}",
  ({ taskBranches }, taskNumber: string, attempt: NamedAttempt) =>
    taskBranches.setAttempt(taskNumber, 0, attempt),
);

const places = { первая: 0, вторая: 1 };

for (const place of ["первая", "вторая"] as const) {
  Given(
    `${place} запись состояния задачи {value} хранит {attempt}`,
    ({ taskBranches }, taskNumber: string, attempt: NamedAttempt) =>
      taskBranches.setAttempt(taskNumber, places[place], attempt),
  );

  Given(
    `${place} запись состояния задачи {value} записана с ошибкой`,
    ({ taskBranches }, taskNumber: string) =>
      taskBranches.setRecord(taskNumber, places[place], { attempts: [], damaged: "{" }),
  );
}

Given(
  "в попытке {value} задачи {value} {checkVerdict}",
  ({ taskBranches }, round: string, taskNumber: string, { ref, verdict }: NamedVerdict) =>
    taskBranches.changeAttempt(taskNumber, Number(round), ({ checks }) => {
      checks.push(writtenCheck(ref, { verdict }));
    }),
);

Given(
  "в попытке {value} задачи {value} {checkWithFinding}",
  ({ taskBranches }, round: string, taskNumber: string, { ref, verdict, text }: NamedFinding) =>
    taskBranches.changeAttempt(taskNumber, Number(round), ({ checks }) => {
      const findings = [{ message: text, location: null, details: null }];
      checks.push(writtenCheck(ref, { verdict, findings }));
    }),
);

/** Документ, оборванный на середине записи. */
const tornDocument = '{"version": 1, ';

Given(
  "документ {value} задачи {value} записан с ошибкой",
  ({ taskBranches }, document: string, taskNumber: string) =>
    taskBranches.change(taskNumber, (branch) => {
      if (document === "task.json") branch.damagedTask = tornDocument;
      else branch.records = [{ attempts: [], damaged: tornDocument }];
    }),
);

Given(
  "документ `task.json` задачи {value} записан в формате {value}",
  ({ taskBranches }, taskNumber: string, version: string) =>
    changeTask(taskBranches, taskNumber, { version: Number(version) }),
);

When(
  "фабрика записывает в ветку задачи {value} {attempt}",
  ({ taskBranches }, taskNumber: string, attempt: NamedAttempt) =>
    taskBranches.commitAttempt(taskNumber, attempt),
);

When(
  "фабрика записывает в ветку задачи {value} остановку `decisionNeeded` с вопросом {text} и вариантами {texts}",
  ({ taskBranches }, taskNumber: string, question: string, options: string[]) =>
    taskBranches.commitNext(taskNumber, ({ task }) => {
      Object.assign(task, askedBy(question, options));
    }),
);

When(
  "фабрика записывает в ветку задачи {value} документ `task.json` с ошибкой",
  ({ taskBranches }, taskNumber: string) =>
    taskBranches.commitNext(taskNumber, (branch) => {
      branch.damagedTask = tornDocument;
    }),
);
