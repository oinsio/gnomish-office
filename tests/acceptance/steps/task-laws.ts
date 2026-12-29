import { expect } from "@playwright/test";
import { simplePipeline } from "../../fixtures/pipeline-files.ts";
import type { LawCommitName } from "../law-branch-past.ts";
import { lawTroubleNames } from "../law-timeline.ts";
import { Given, Then, When } from "../scenario-test.ts";

/** Какой коммит ветки для новых задач называет сценарий. */
const commitNames: Record<string, LawCommitName> = {
  нынешнем: "current",
  прежнем: "previous",
  "самом старом": "oldest",
};

Given(
  /^задача `(.+)` взята в работу на (нынешнем|прежнем|самом старом) коммите ветки для новых задач$/,
  ({ lawTimeline }, taskNumber: string, name: string) =>
    lawTimeline.take(taskNumber, commitNames[name] ?? "current"),
);

Given(
  "фабрика {value} ведёт {value} задач на этапе {value}, взятых в работу на прежнем коммите ветки для новых задач",
  ({ lawTimeline, snapshots }, name: string, count: string, stage: string) => {
    const taskIds = Array.from(
      { length: Number(count) },
      (_, index) => `github:anna/${name}#${200 + index}`,
    );
    snapshots.changeSlots(name, ({ tasks }) => {
      tasks.push(...taskIds.map((taskId) => ({ taskId, stage })));
    });
    for (const taskId of taskIds)
      lawTimeline.take(taskId.slice(taskId.indexOf("#") + 1), "previous");
  },
);

Given(
  /^задача `(.+)` возвращена в работу на (нынешнем|прежнем|самом старом) коммите ветки для новых задач$/,
  ({ lawTimeline }, taskNumber: string, name: string) =>
    lawTimeline.resume(taskNumber, commitNames[name]),
);

Given(
  "последняя запись в ветке задачи {value} говорит о возврате в работу",
  ({ lawTimeline }, taskNumber: string) => lawTimeline.resume(taskNumber),
);

Given(
  "в ветке задачи {value} после возврата есть запись о круге",
  ({ lawTimeline }, taskNumber: string) => lawTimeline.addRound(taskNumber),
);

Given(
  "после этого в ветке для новых задач клона фабрики {value} появился новый коммит",
  ({ lawTimeline }, project: string) => lawTimeline.past.moveOn(project),
);

Given(
  "документ задачи {value} называет базой прежний коммит ветки для новых задач, а не ветку",
  ({ lawTimeline }, taskNumber: string) => {
    const { project } = lawTimeline.findTask(taskNumber);
    const commit = lawTimeline.commitOf(project, "previous");
    lawTimeline.describeBase(taskNumber, {
      baseCommit: commit,
      baseRef: commit,
      baseKind: "commit",
    });
  },
);

Given("документ задачи {value} не называет базу", ({ lawTimeline }, taskNumber: string) =>
  lawTimeline.describeBase(taskNumber, { baseCommit: null, baseRef: null, baseKind: null }),
);

Given(
  "задача {value} возвращена в работу, а её базой служит тег {value}",
  ({ lawTimeline }, taskNumber: string, tag: string) => {
    const { project } = lawTimeline.findTask(taskNumber);
    const baseCommit = lawTimeline.commitOf(project, "current");
    lawTimeline.describeBase(taskNumber, { baseCommit, baseRef: tag, baseKind: "tag" });
    lawTimeline.resume(taskNumber);
  },
);

Given(
  "задача {value} возвращена в работу раньше самой старой записи истории ветки для новых задач",
  ({ lawTimeline }, taskNumber: string) => lawTimeline.resumeBeforeHistory(taskNumber),
);

/** Ветки нет, пока сценарий её не создал. Хранилище при этом должно быть, иначе отказ был бы другим. */
Given(
  "в клоне фабрики {value} нет ветки задачи {value}",
  ({ projectPipelines }, project: string, _taskId: string) => {
    projectPipelines.open(projectPipelines.cloneOf(project));
  },
);

Given(
  "в прежнем коммите ветки для новых задач цель этапа {value} равна {value}",
  ({ lawTimeline }, stage: string, purpose: string) =>
    lawTimeline.past.describeEarlier(lawTimeline.onlyProject(), "previous", ({ pipeline }) => {
      const written = pipeline.stages.get(stage);
      if (!written) throw new Error(`В конвейере нет этапа ${stage}`);
      written.purpose = purpose;
    }),
);

Given(
  "в прежнем коммите ветки для новых задач инструкция работника этапа {value} равна {value}",
  ({ lawTimeline }, stage: string, text: string) =>
    lawTimeline.past.describeEarlier(
      lawTimeline.onlyProject(),
      "previous",
      ({ pipeline, others }) => {
        const written = pipeline.stages.get(stage);
        if (!written) throw new Error(`В конвейере нет этапа ${stage}`);
        written.instructions = `stages/${stage}/instructions.md`;
        others.set(`.gnomish/stages/${stage}/instructions.md`, text);
      },
    ),
);

Given(
  "в прежнем коммите ветки для новых задач конвейер состоит из этапов {values}",
  ({ lawTimeline }, names: string[]) =>
    lawTimeline.past.describeEarlier(lawTimeline.onlyProject(), "previous", ({ pipeline }) => {
      pipeline.order = [...names];
      const plain = simplePipeline(names).stages;
      pipeline.stages = new Map(
        names.map((name) => [name, pipeline.stages.get(name) ?? plain.get(name) ?? {}]),
      );
    }),
);

When(
  "в ветке задачи {value} появляется запись о возврате в работу",
  ({ lawTimeline }, taskNumber: string) => lawTimeline.resumeNow(taskNumber),
);

Then(
  "коммит закона задачи {value} равен коммиту, на котором её взяли",
  async ({ lawTimeline, taskLawFacts }, taskNumber: string) => {
    expect(await taskLawFacts.commitOf(taskNumber)).toBe(lawTimeline.takenAt(taskNumber));
  },
);

Then(
  "коммит закона задачи {value} равен коммиту, на котором её вернули в работу",
  async ({ lawTimeline, taskLawFacts }, taskNumber: string) => {
    expect(await taskLawFacts.commitOf(taskNumber)).toBe(lawTimeline.resumedAt(taskNumber));
  },
);

Then(
  "коммит закона задачи {value} равен коммиту из её документа",
  async ({ lawTimeline, taskLawFacts }, taskNumber: string) => {
    const { project } = lawTimeline.findTask(taskNumber);
    expect(await taskLawFacts.commitOf(taskNumber)).toBe(lawTimeline.commitOf(project, "previous"));
  },
);

Then(
  "коммит закона задачи {value} равен коммиту конвейера фабрики {value}",
  async ({ pipelineFacts, taskLawFacts }, taskNumber: string, project: string) => {
    const { commit } = await pipelineFacts.known(project);
    expect(await taskLawFacts.commitOf(taskNumber)).toBe(commit);
  },
);

Then(
  "не позже чем через {seconds} коммит закона задачи {value} равен коммиту конвейера фабрики {value}",
  async ({ pipelineFacts, taskLawFacts }, timeout: number, taskNumber: string, project: string) => {
    const { commit } = await pipelineFacts.known(project);
    await taskLawFacts.waitForCommit(taskNumber, commit, timeout);
  },
);

Then(
  "коммит закона задачи {value} не равен коммиту конвейера фабрики {value}",
  async ({ pipelineFacts, taskLawFacts }, taskNumber: string, project: string) => {
    const { commit } = await pipelineFacts.known(project);
    expect((await taskLawFacts.lawOf(taskNumber)).state).toBe("known");
    expect(await taskLawFacts.commitOf(taskNumber)).not.toBe(commit);
  },
);

Then(
  "коммит закона задачи {value} неизвестен по причине {text}",
  async ({ taskLawFacts }, taskNumber: string, reason: string) => {
    const law = await taskLawFacts.lawOf(taskNumber);
    expect(law.state === "unknown" ? lawTroubleNames[law.reason] : law).toBe(reason);
  },
);

Then(
  "приложение не читало историю ветки для новых задач в клоне {value}",
  async ({ computer, workshopPage }, clone: string) => {
    await workshopPage.waitUntilShown();
    const runs = computer.git.runsIn(computer.real(clone));
    expect(runs.length).toBeGreaterThan(0);
    expect(runs.filter(({ words }) => words.includes("--walk-reflogs"))).toEqual([]);
  },
);
