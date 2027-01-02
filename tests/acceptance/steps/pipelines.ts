import { expect } from "@playwright/test";
import { defineParameterType } from "playwright-bdd";
import type { PipelineFacts } from "../pipeline-facts.ts";
import { Given, type NamedStage, Then } from "../scenario-test.ts";
import { usualWaitMs } from "../usual-wait.ts";
import { commandOfLength } from "./written-checks.ts";

async function expectStages(
  facts: PipelineFacts,
  project: string,
  names: string[],
  timeout = usualWaitMs,
) {
  const read = await facts.readKnowledge(project);
  const readNames = () => {
    const knowledge = read();
    return knowledge?.state === "known"
      ? knowledge.pipeline.stages.map(({ name }) => name)
      : knowledge;
  };
  await expect.poll(readNames, { timeout }).toEqual(names);
}

Then(
  "конвейер фабрики {value} состоит из этапов {values}",
  ({ pipelineFacts }, project: string, names: string[]) =>
    expectStages(pipelineFacts, project, names),
);

Given(
  "конвейер фабрики {value} состоит из этапов {values}",
  async ({ pipelineFacts, projectPipelines }, project: string, names: string[]) => {
    projectPipelines.setStages(projectPipelines.cloneOf(project), names);
    await expectStages(pipelineFacts, project, names);
  },
);

Then(
  "не позже чем через {seconds} конвейер фабрики {value} состоит из этапов {values}",
  ({ pipelineFacts }, limitMs: number, project: string, names: string[]) =>
    expectStages(pipelineFacts, project, names, limitMs),
);

Then(
  "коммит конвейера фабрики {value} совпадает с коммитом основной ветки клона {value}",
  async ({ pipelineFacts, projectPipelines }, project: string, clone: string) => {
    const { commit } = await pipelineFacts.known(project);
    expect(commit).toBe(projectPipelines.open(clone).git.commitOf("main"));
  },
);

Then("конвейер фабрики {value} неизвестен", async ({ pipelineFacts }, project: string) => {
  expect((await pipelineFacts.waitUntilRead(project)).state).toBe("unknown");
});

const executors = { агент: "agent", команда: "command" };

Then(
  /^работу этапа `([^`]+)` фабрики `([^`]+)` выполняет (агент|команда)$/,
  async ({ pipelineFacts }, name: string, project: string, who: keyof typeof executors) => {
    const { executor } = await pipelineFacts.stage(project, name);
    expect(executor.kind).toBe(executors[who]);
  },
);

Then(
  "работу этапа {value} фабрики {value} выполняет программа {value}",
  async ({ pipelineFacts }, stage: string, project: string, name: string) => {
    const { executor } = await pipelineFacts.stage(project, stage);
    expect(executor).toEqual({ kind: "program", name });
  },
);

Then(
  "исполнитель этапа {value} фабрики {value} неизвестен и назван {value}",
  async ({ pipelineFacts }, stage: string, project: string, word: string) => {
    const { executor } = await pipelineFacts.stage(project, stage);
    expect(executor).toEqual({ kind: "unknown", word });
  },
);

Then(
  "на этапе {value} фабрики {value} назначен арбитр",
  async ({ pipelineFacts }, name: string, project: string) => {
    expect((await pipelineFacts.stage(project, name)).arbiter).not.toBeNull();
  },
);

Then(
  "на этапе {value} фабрики {value} арбитра нет",
  async ({ pipelineFacts }, name: string, project: string) => {
    expect((await pipelineFacts.stage(project, name)).arbiter).toBeNull();
  },
);

Then(
  "на этапе {value} фабрики {value} стоит контрольная точка",
  async ({ pipelineFacts }, name: string, project: string) => {
    expect((await pipelineFacts.stage(project, name)).hasCheckpoint).toBe(true);
  },
);

Then(
  "на этапе {value} фабрики {value} контрольной точки нет",
  async ({ pipelineFacts }, name: string, project: string) => {
    expect((await pipelineFacts.stage(project, name)).hasCheckpoint).toBe(false);
  },
);

Then(
  "у этапа {value} фабрики {value} проверок нет",
  async ({ pipelineFacts }, name: string, project: string) => {
    expect((await pipelineFacts.stage(project, name)).checks).toEqual([]);
  },
);

Then(
  "у этапа {value} фабрики {value} по порядку стоят проверки {values}",
  async ({ pipelineFacts }, name: string, project: string, labels: string[]) => {
    const { checks } = await pipelineFacts.stage(project, name);
    expect(checks.map(({ label }) => label)).toEqual(labels);
  },
);

Then(
  "команда проверки {value} этапа {factoryStage} равна {value}",
  async ({ pipelineFacts }, label: string, { stage, project }: NamedStage, command: string) => {
    expect((await pipelineFacts.check(project, stage, label)).command).toBe(command);
  },
);

Then(
  "проверка {value} этапа {value} фабрики {value} останавливает задачу",
  async ({ pipelineFacts }, label: string, stage: string, project: string) => {
    expect((await pipelineFacts.check(project, stage, label)).isAdvisory).toBe(false);
  },
);

Then(
  "проверка {value} этапа {value} фабрики {value} только советует",
  async ({ pipelineFacts }, label: string, stage: string, project: string) => {
    expect((await pipelineFacts.check(project, stage, label)).isAdvisory).toBe(true);
  },
);

const keepers: Record<string, string> = { "гном-судья": "judge", котёнок: "kitten" };

defineParameterType({
  name: "keeper",
  regexp: /гном-судья|котёнок/,
  transformer: (who: string) => keepers[who],
});

Then(
  "проверку {value} этапа {factoryStage} ведёт {keeper}",
  async ({ pipelineFacts }, label: string, { stage, project }: NamedStage, who: string) => {
    expect((await pipelineFacts.check(project, stage, label)).keeper).toBe(who);
  },
);

Then(
  "неизвестно, кто ведёт проверку {value} этапа {value} фабрики {value}",
  async ({ pipelineFacts }, label: string, stage: string, project: string) => {
    expect((await pipelineFacts.check(project, stage, label)).keeper).toBeNull();
  },
);

Then(
  "у первой проверки этапа {value} фабрики {value} названия нет",
  async ({ pipelineFacts }, stage: string, project: string) => {
    expect((await pipelineFacts.firstCheck(project, stage)).label).toBeNull();
  },
);

Then(
  "первая проверка этапа {factoryStage} названа видом {value} и именем {value}",
  async ({ pipelineFacts }, { stage, project }: NamedStage, kindWord: string, name: string) => {
    const check = await pipelineFacts.firstCheck(project, stage);
    expect(check).toMatchObject({ kindWord, givenName: name });
  },
);

Then(
  /^название первой проверки этапа `([^`]+)` фабрики `([^`]+)` занимает (\d+) знак(?:а|ов)?$/,
  async ({ pipelineFacts }, stage: string, project: string, length: string) => {
    const { label } = await pipelineFacts.firstCheck(project, stage);
    expect(label).toHaveLength(Number(length));
  },
);

Then(
  "название первой проверки этапа {value} фабрики {value} кончается так же, как команда",
  async ({ pipelineFacts }, stage: string, project: string) => {
    const { label } = await pipelineFacts.firstCheck(project, stage);
    expect(label?.slice(-3)).toBe(commandOfLength(80).slice(-3));
  },
);

Then(
  "название первой проверки этапа {value} фабрики {value} кончается многоточием",
  async ({ pipelineFacts }, stage: string, project: string) => {
    const { label } = await pipelineFacts.firstCheck(project, stage);
    expect(label?.slice(-1)).toBe("…");
  },
);
