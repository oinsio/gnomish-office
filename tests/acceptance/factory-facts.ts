import { expect } from "@playwright/test";
import type { FactoryDetails } from "../../src/observation/contract.ts";
import type { Application } from "./application.ts";

type KnownFactory = FactoryDetails["factories"][number];

/** Сколько ждать сведений, если сценарий не назвал срок. */
const usualWaitMs = 5000;

/** То, что приложение присылает странице о задачах фабрик. */
export function createFactoryFacts(application: Application) {
  let events: ReturnType<Application["readFound"]> | undefined;

  /** Ждёт, пока сведения о фабрике станут такими. Без срока хватает обычного ожидания. */
  async function expectFact<Fact>(
    project: string,
    read: (known: KnownFactory) => Fact,
    expected: unknown,
    timeout = usualWaitMs,
  ) {
    events ??= application.readFound();
    const { details } = await events;
    const readFact = () => {
      const known = details()?.factories.find(({ factory }) => factory.project === project);
      return known && read(known);
    };
    await expect.poll(readFact, { timeout }).toEqual(expected);
  }

  return { expectFact };
}

export type FactoryFacts = ReturnType<typeof createFactoryFacts>;
