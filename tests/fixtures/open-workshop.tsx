import { act, screen, within } from "@testing-library/react";
import type { FactoryDetails } from "../../src/observation/contract.ts";
import { annaHome, factory, factoryList } from "./factory-lists.ts";
import { createFakeScene } from "./fake-scene.ts";
import {
  awaitingOf,
  factoryDetails,
  knownPipeline,
  knownTasks,
  pipelinesOf,
  showOffice,
} from "./show-office.tsx";

const bakery = factory("bakery");

type Known = Partial<Omit<FactoryDetails["factories"][number], "executable">>;
type Shown = Omit<NonNullable<Parameters<typeof showOffice>[0]>, "details"> & { known?: Known };

/** Открывает цех фабрики `bakery` с этапами `specify` и `deliver`, если тест не назвал других. */
export async function openWorkshop({ known = {}, ...shown }: Shown = {}, workLimit = 10) {
  const query = new URLSearchParams({ home: annaHome, project: "bakery", instance: "default" });
  history.replaceState(null, "", `/workshop?${query}`);
  const scene = createFakeScene();
  const page = showOffice({
    list: factoryList([bakery]),
    pipelines: pipelinesOf([bakery, knownPipeline(["specify", "deliver"], workLimit)]),
    awaiting: awaitingOf(knownTasks(0)),
    scene: scene.access,
    details: factoryDetails([known]),
    ...shown,
  });
  await act(async () => undefined);
  return {
    ...page,
    scene,
    learn: (next: Known) => page.update({ details: factoryDetails([next]) }),
  };
}

/** Задачи в работе на этапе `specify`. */
export const inWork = (...numbers: string[]) => ({
  tasksInProgress: numbers.map((taskNumber) => ({
    taskId: `github:anna/bakery#${taskNumber}`,
    taskNumber,
    stage: "specify",
    attempt: 0,
    work: null,
  })),
});

/** Строка задачи, по которой открывается её карточка. */
export const lineOf = (taskNumber: string) =>
  screen.getByRole("button", { name: new RegExp(`^Задача ${taskNumber}[: ]`) });

export const card = () => screen.queryByRole("dialog");

/** Окно открытой карточки. */
export const inCard = () => within(screen.getByRole("dialog"));

/** Открывает цех с задачей 170 на этапе `specify` и её карточку. */
export async function openCard(shown: Parameters<typeof openWorkshop>[0] = {}) {
  const page = await openWorkshop({ known: inWork("170"), ...shown });
  await page.user.click(lineOf("170"));
  return page;
}

/** Раздел открытой карточки. */
export const section = (name: string) => inCard().queryByRole("region", { name });

/** Тексты раздела по порядку. */
export const linesOf = (name: string) =>
  [...(section(name)?.querySelectorAll("p, li, h4, h5, button") ?? [])].map(
    ({ textContent }) => textContent,
  );
