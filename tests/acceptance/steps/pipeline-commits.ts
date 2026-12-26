import { expect } from "@playwright/test";
import type { Application } from "../application.ts";
import type { PipelineFacts } from "../pipeline-facts.ts";
import type { ProjectPipelines } from "../project-pipelines.ts";
import { Then, When } from "../scenario-test.ts";

/** Обычный промежуток сверки и секунда запаса. */
const checkIntervalMs = 61_000;
const usualInterval = 60;

type Arrival = {
  application: Application;
  pipelineFacts: PipelineFacts;
  projectPipelines: ProjectPipelines;
};

/**
 * Делает коммит и переводит часы приложения на минуту вперёд. Обычный промежуток сверки кончается, и
 * сценарий не ждёт настоящую минуту. Когда приложение сверяет клоны само, проверяет pipeline-watch.test.ts.
 */
async function arrive(
  { application, pipelineFacts, projectPipelines }: Arrival,
  project: string,
  commit: () => void,
) {
  await pipelineFacts.waitUntilRead(project);
  commit();
  application.passTime(checkIntervalMs);
  // Таймер приложения идёт по настоящим часам. Прежний промежуток, заданный снова, заводит его заново.
  await application.ask("POST", "/api/check-interval", { seconds: usualInterval });
  const commitName = projectPipelines.open(projectPipelines.cloneOf(project)).git.commitOf("main");
  const read = await pipelineFacts.readKnowledge(project);
  await expect
    .poll(() => {
      const knowledge = read();
      return knowledge?.state === "known" ? knowledge.commit : knowledge?.state;
    })
    .toMatch(new RegExp(`^(${commitName}|unknown)$`));
}

When(
  "в основную ветку клона фабрики {value} приходит коммит с этапами {values}",
  async ({ application, pipelineFacts, projectPipelines }, project: string, names: string[]) =>
    arrive({ application, pipelineFacts, projectPipelines }, project, () =>
      projectPipelines.replaceStages(project, names),
    ),
);

When(
  "в основную ветку клона фабрики {value} приходит коммит с пределом задач в работе {value}",
  async ({ application, pipelineFacts, projectPipelines }, project: string, limit: string) =>
    arrive({ application, pipelineFacts, projectPipelines }, project, () =>
      projectPipelines.change(project, ({ pipeline }) => {
        pipeline.workLimit = limit;
      }),
    ),
);

When(
  "в основную ветку клона фабрики {value} приходит коммит с номером формата {value}",
  async ({ application, pipelineFacts, projectPipelines }, project: string, version: string) =>
    arrive({ application, pipelineFacts, projectPipelines }, project, () =>
      projectPipelines.change(project, ({ pipeline }) => {
        pipeline.schemaVersion = version;
      }),
    ),
);

async function expectLimit(facts: PipelineFacts, project: string, limit: number, timeout = 5000) {
  const read = await facts.readKnowledge(project);
  const readLimit = () => {
    const knowledge = read();
    return knowledge?.state === "known" ? knowledge.workLimit : knowledge?.state;
  };
  await expect.poll(readLimit, { timeout }).toBe(limit);
}

Then(
  "предел задач в работе фабрики {value} равен {int}",
  ({ pipelineFacts }, project: string, limit: number) => expectLimit(pipelineFacts, project, limit),
);

Then(
  "не позже чем через {seconds} предел задач в работе фабрики {value} равен {int}",
  ({ pipelineFacts }, timeout: number, project: string, limit: number) =>
    expectLimit(pipelineFacts, project, limit, timeout),
);
