import { expect } from "@playwright/test";
import type { PipelineKnowledge } from "../../src/observation/pipeline-contract.ts";
import type { Check, Stage } from "../../src/workshop/pipeline.ts";
import type { Application } from "./application.ts";

/** То, что приложение присылает странице о конвейерах. */
export function createPipelineFacts(application: Application) {
  async function readKnowledge(project: string): Promise<() => PipelineKnowledge | undefined> {
    const events = await application.readFound();
    return () =>
      events.pipelines()?.factories.find(({ factory }) => factory.project === project)?.knowledge;
  }

  /** Ждёт, пока приложение прочитает конвейер или назовёт причину отказа. */
  async function waitUntilRead(project: string): Promise<PipelineKnowledge> {
    const read = await readKnowledge(project);
    await expect.poll(() => read()?.state).toMatch(/^(known|unknown)$/);
    const knowledge = read();
    if (!knowledge) throw new Error(`О конвейере проекта ${project} ничего не известно`);
    return knowledge;
  }

  async function known(project: string) {
    const knowledge = await waitUntilRead(project);
    if (knowledge.state !== "known") {
      throw new Error(`Конвейер проекта ${project} неизвестен: ${JSON.stringify(knowledge)}`);
    }
    return knowledge;
  }

  async function stage(project: string, name: string): Promise<Stage> {
    const { pipeline } = await known(project);
    const found = pipeline.stages.find((candidate) => candidate.name === name);
    if (!found) throw new Error(`В конвейере проекта ${project} нет этапа ${name}`);
    return found;
  }

  async function check(project: string, stageName: string, label: string): Promise<Check> {
    const { checks } = await stage(project, stageName);
    const found = checks.find((candidate) => candidate.label === label);
    if (!found) throw new Error(`На этапе ${stageName} нет проверки «${label}»`);
    return found;
  }

  async function firstCheck(project: string, stageName: string): Promise<Check> {
    const [first] = (await stage(project, stageName)).checks;
    if (!first) throw new Error(`На этапе ${stageName} нет проверок`);
    return first;
  }

  return { readKnowledge, waitUntilRead, known, stage, check, firstCheck };
}

export type PipelineFacts = ReturnType<typeof createPipelineFacts>;
