import { screen, within } from "@testing-library/react";
import type { Stage } from "../../src/workshop/pipeline.ts";
import { factory } from "./factory-lists.ts";
import { openWorkshop } from "./open-workshop.tsx";
import { plainStage } from "./plain-stage.ts";
import { pipelinesOf } from "./show-office.tsx";

const lawCommit = {
  state: "known",
  workLimit: 10,
  committedAt: "2026-01-14T21:30:00Z",
} as const;

/** Конвейер фабрики `bakery` из одного этапа `specify`, о котором сказано только названное. */
export const lawWith = (
  stage: Partial<Stage>,
  commit = "3bb10ebb00000000000000000000000000000000",
) => {
  const pipeline = { stages: [plainStage("specify", stage)] };
  return pipelinesOf([factory("bakery"), { ...lawCommit, pipeline, commit }]);
};

/** Открывает цех фабрики `bakery` и окно её этапа `specify`. */
export async function openStage(
  stage: Partial<Stage> = {},
  language = "ru",
  shown: Parameters<typeof openWorkshop>[0] = {},
) {
  const page = await openWorkshop({ pipelines: lawWith(stage), language, ...shown });
  await page.user.click(screen.getByRole("button", { name: "1. specify" }));
  return page;
}

/** Части открытого окна этапа. */
export const inWindow = () => within(screen.getByRole("dialog"));
/** Кнопка в окне. У раздела и блока она стоит в заголовке. */
export const fold = (name: string) => inWindow().getByRole("button", { name });
export const isUnfolded = (name: string) => fold(name).getAttribute("aria-expanded") === "true";
