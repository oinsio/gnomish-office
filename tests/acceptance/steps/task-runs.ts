import { expect } from "@playwright/test";
import type { LawCommitName } from "../law-branch-past.ts";
import { lawTroubleNames } from "../law-timeline.ts";
import { Given, Then } from "../scenario-test.ts";
import type { TaskLawFacts } from "../task-law-facts.ts";

/** Какой по счёту подход называет сценарий. */
const runPlaces: Record<string, number> = { первого: 0, второго: 1, третьего: 2 };
const commitNames: Record<string, LawCommitName> = {
  "самому старому": "oldest",
  прежнему: "previous",
};

/** Закон подхода задачи: его коммит или слова о причине, по которой он неизвестен. */
async function lawOfRun(facts: TaskLawFacts, taskNumber: string, ordinal: string) {
  const runs = await facts.runsOf(taskNumber);
  const law = runs[runPlaces[ordinal] ?? -1]?.law;
  if (!law) throw new Error(`У задачи ${taskNumber} нет ${ordinal} подхода`);
  return law.state === "known" ? law.commit : lawTroubleNames[law.reason];
}

Given(
  "в ветке задачи {value} записана попытка {numberAtStage} с итогом {value}",
  ({ lawTimeline }, taskNumber: string, { taskNumber: round, stage }, result: string) =>
    lawTimeline.recordAttempt(taskNumber, { stage, round: Number(round), result }),
);

Given(
  "в ветке задачи {value} после возврата записана попытка {numberAtStage}",
  ({ lawTimeline }, taskNumber: string, { taskNumber: round, stage }) =>
    lawTimeline.recordAttempt(taskNumber, { stage, round: Number(round), result: "passed" }),
);

Given(
  "в клоне {value} нельзя прочитать историю ветки для новых задач",
  ({ computer, projectPipelines }, clone: string) => {
    projectPipelines.open(clone);
    computer.git.refuseIn(computer.real(clone), "--walk-reflogs");
  },
);

Then(
  "у задачи {value} известно {value} подхода",
  async ({ taskLawFacts }, taskNumber: string, count: string) => {
    expect(await taskLawFacts.runsOf(taskNumber)).toHaveLength(Number(count));
  },
);

Then(
  /^коммит закона (первого|второго|третьего) подхода задачи `(.+)` равен (самому старому|прежнему) коммиту ветки для новых задач$/,
  async ({ taskLawFacts, lawTimeline }, ordinal: string, taskNumber: string, name: string) => {
    const { project } = lawTimeline.findTask(taskNumber);
    const expected = lawTimeline.commitOf(project, commitNames[name] ?? "previous");
    expect(await lawOfRun(taskLawFacts, taskNumber, ordinal)).toBe(expected);
  },
);

Then(
  /^коммит закона (первого|второго|третьего) подхода задачи `(.+)` равен коммиту конвейера фабрики `(.+)`$/,
  async ({ taskLawFacts, pipelineFacts }, ordinal: string, taskNumber: string, project: string) => {
    const { commit } = await pipelineFacts.known(project);
    expect(await lawOfRun(taskLawFacts, taskNumber, ordinal)).toBe(commit);
  },
);

Then(
  /^коммит закона (первого|второго|третьего) подхода задачи `(.+)` неизвестен по причине «(.+)»$/,
  async ({ taskLawFacts }, ordinal: string, taskNumber: string, reason: string) => {
    expect(await lawOfRun(taskLawFacts, taskNumber, ordinal)).toBe(reason);
  },
);

Then(
  "строка {text} в карточке называет первые {int} знаков коммита конвейера фабрики {value}",
  async ({ taskCard, pipelineFacts }, words: string, length: number, project: string) => {
    const { commit } = await pipelineFacts.known(project);
    const line = taskCard.card.locator("p").filter({ hasText: words });
    await expect(line).toContainText(commit.slice(0, length));
    await expect(line).not.toContainText(commit.slice(0, length + 1));
  },
);
