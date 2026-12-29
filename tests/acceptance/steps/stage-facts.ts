import { expect } from "@playwright/test";
import { defineParameterType } from "playwright-bdd";
import type { LawSetting } from "../../../src/workshop/pipeline.ts";
import type { PipelineFacts } from "../pipeline-facts.ts";
import { type NamedStage, Then, valuesIn } from "../scenario-test.ts";

/** Чьи это настройки закона и на каком этапе фабрики. */
type SettingsOwner = NamedStage & { owner: "executor" | "lastCheck" | "arbiter" | "stage" };

const owners: Record<string, SettingsOwner["owner"]> = {
  "исполнителя работы": "executor",
  "последней проверки": "lastCheck",
  арбитра: "arbiter",
};

/** Например: исполнителя работы этапа `implement` фабрики `bakery`. */
defineParameterType({
  name: "settingsOwner",
  regexp: /(?:(исполнителя работы|последней проверки|арбитра) )?этапа `([^`]*)` фабрики `([^`]*)`/,
  transformer: (owner: string | undefined, stage: string, project: string): SettingsOwner => ({
    owner: owners[owner ?? ""] ?? "stage",
    stage,
    project,
  }),
});

/** Части значения настройки: значениями `Read` и `Edit`. */
defineParameterType({
  name: "settingValues",
  regexp: /значени(?:ем|ями) (`[^`]*`(?:, `[^`]*`)*(?: и `[^`]*`)?)/,
  transformer: (values: string) => valuesIn(values),
});

/** Например: агент `claude` на модели `opus`. */
defineParameterType({
  name: "modelAgent",
  regexp: /агент `([^`]*)` на модели `([^`]*)`/,
  transformer: (name: string, model: string) => ({ kind: "agent", name, model }),
});

/** Агент, каким его называет шаг: имя и модель известны всегда. */
type ModelAgent = { kind: string; name: string; model: string };

const stageOf = (facts: PipelineFacts, { stage, project }: NamedStage) =>
  facts.stage(project, stage);

Then("цель этапа {factoryStage} равна {value}", async ({ pipelineFacts }, named, purpose) => {
  expect((await stageOf(pipelineFacts, named)).purpose).toBe(purpose);
});

Then("цель этапа {factoryStage} неизвестна", async ({ pipelineFacts }, named) => {
  expect((await stageOf(pipelineFacts, named)).purpose).toBeNull();
});

Then(
  "предел попыток этапа {factoryStage} равен {value}",
  async ({ pipelineFacts }, named, limit) => {
    expect((await stageOf(pipelineFacts, named)).attemptLimit).toBe(Number(limit));
  },
);

Then("предел попыток этапа {factoryStage} неизвестен", async ({ pipelineFacts }, named) => {
  expect((await stageOf(pipelineFacts, named)).attemptLimit).toBeNull();
});

/** Что известно об исполнителе работы. У команды и программы модели нет вовсе. */
async function knownAboutWorker(facts: PipelineFacts, named: NamedStage) {
  const { executor } = await stageOf(facts, named);
  return executor.kind === "agent" ? executor : { name: null, model: null };
}

Then("имя агента этапа {factoryStage} равно {value}", async ({ pipelineFacts }, named, name) => {
  expect((await knownAboutWorker(pipelineFacts, named)).name).toBe(name);
});

Then("имя агента этапа {factoryStage} неизвестно", async ({ pipelineFacts }, named) => {
  expect((await knownAboutWorker(pipelineFacts, named)).name).toBeNull();
});

Then(
  "модель исполнителя этапа {factoryStage} равна {value}",
  async ({ pipelineFacts }, named, model) => {
    expect((await knownAboutWorker(pipelineFacts, named)).model).toBe(model);
  },
);

Then("модель исполнителя этапа {factoryStage} неизвестна", async ({ pipelineFacts }, named) => {
  expect((await knownAboutWorker(pipelineFacts, named)).model).toBeNull();
});

const judgementOf = async (facts: PipelineFacts, label: string, { stage, project }: NamedStage) =>
  (await facts.check(project, stage, label)).judgement;

Then(
  "оценку {value} этапа {factoryStage} ведёт {modelAgent}",
  async ({ pipelineFacts }, label: string, named: NamedStage, agent: ModelAgent) => {
    expect((await judgementOf(pipelineFacts, label, named))?.executor).toEqual(agent);
  },
);

Then(
  "число голосов оценки {value} этапа {factoryStage} равно {value}",
  async ({ pipelineFacts }, label: string, named: NamedStage, votes: string) => {
    expect((await judgementOf(pipelineFacts, label, named))?.votes).toBe(Number(votes));
  },
);

Then(
  "число голосов оценки {value} этапа {factoryStage} неизвестно",
  async ({ pipelineFacts }, label: string, named: NamedStage) => {
    expect((await judgementOf(pipelineFacts, label, named))?.votes).toBeNull();
  },
);

Then(
  "выбор на этапе {factoryStage} делает {modelAgent}",
  async ({ pipelineFacts }, named: NamedStage, agent: ModelAgent) => {
    expect((await stageOf(pipelineFacts, named)).arbiter?.executor).toEqual(agent);
  },
);

Then(
  "предел решений арбитра этапа {factoryStage} равен {value}",
  async ({ pipelineFacts }, named, limit) => {
    expect((await stageOf(pipelineFacts, named)).arbiter?.decisionLimit).toBe(Number(limit));
  },
);

Then("предел решений арбитра этапа {factoryStage} неизвестен", async ({ pipelineFacts }, named) => {
  expect((await stageOf(pipelineFacts, named)).arbiter?.decisionLimit).toBeNull();
});

async function findSetting(
  facts: PipelineFacts,
  name: string,
  { owner, ...named }: SettingsOwner,
): Promise<LawSetting> {
  const { executorSettings, checks, arbiter, settings } = await stageOf(facts, named);
  const known = {
    executor: executorSettings,
    lastCheck: checks.at(-1)?.settings,
    arbiter: arbiter?.settings,
    stage: settings,
  }[owner];
  const found = known?.find((setting) => setting.name === name);
  if (!found) throw new Error(`Настройки ${name} нет среди ${JSON.stringify(known)}`);
  return found;
}

Then(
  "у {settingsOwner} есть настройка {value} со {settingValues}",
  async ({ pipelineFacts }, owner: SettingsOwner, name: string, values: string[]) => {
    expect((await findSetting(pipelineFacts, name, owner)).values).toEqual(values);
  },
);

Then(
  "комментарий настройки {value} {settingsOwner} состоит из строк {values}",
  async ({ pipelineFacts }, name: string, owner: SettingsOwner, lines: string[]) => {
    const { comment } = await findSetting(pipelineFacts, name, owner);
    expect(comment?.split("\n")).toEqual(lines);
  },
);

Then(
  "у настройки {value} {settingsOwner} комментария нет",
  async ({ pipelineFacts }, name: string, owner: SettingsOwner) => {
    expect((await findSetting(pipelineFacts, name, owner)).comment).toBeNull();
  },
);
