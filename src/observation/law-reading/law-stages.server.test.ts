import { join } from "node:path";
import { expect, onTestFinished, test } from "vitest";
import { createGitClone } from "../../../tests/fixtures/git-clone.ts";
import { withoutComputerSettings } from "../../../tests/fixtures/git-settings.ts";
import { pipelineFiles, simplePipeline } from "../../../tests/fixtures/pipeline-files.ts";
import { createTemporaryFolder } from "../../../tests/fixtures/temporary-folder.ts";
import { createGitStart, hasRepository } from "../git/git-run.ts";
import { createPipelineSource } from "../pipeline-reading/pipeline-source.ts";
import { createLawStages } from "./law-stages.ts";

const bakery = { home: "/home/anna/.gnomish", project: "bakery", instanceName: "default" };
const startGit = createGitStart({ ...process.env, ...withoutComputerSettings });

/** Закон из этапов с такими целями. Этапы идут в порядке записи. */
function law(purposes: Record<string, string>) {
  const pipeline = simplePipeline(Object.keys(purposes));
  for (const [name, purpose] of Object.entries(purposes)) {
    pipeline.stages.set(name, { ...pipeline.stages.get(name), purpose });
  }
  return new Map(
    Array.from(pipelineFiles(pipeline), ([path, text]) => [`.gnomish/${path}`, text] as const),
  );
}

/** Клон с прежним и нынешним коммитом закона и чтение этапов из него. */
function openClone(before: Record<string, string>, now: Record<string, string>) {
  const folder = createTemporaryFolder();
  onTestFinished(folder.remove);
  const clone = createGitClone(join(folder.path, "bakery"));
  clone.commitTo("main", law(before));
  const previous = clone.commitOf("main");
  clone.commitTo("main", law(now));
  const stages = createLawStages(startGit, createPipelineSource({ startGit, hasRepository }).read);
  stages.followFactories([{ factory: bakery, executable: { clone: clone.folder } }]);
  const read = (stage: string, commit = previous) =>
    stages.read({ factory: bakery, commit, stage, comparedTo: clone.commitOf("main") });
  return { read, stages };
}

// Scenario: ui/stage-window / Закон задачи вместо закона для новых задач
test("Этап читается из названного коммита, а не из ветки для новых задач", async () => {
  const { read } = openClone({ implement: "По-старому" }, { implement: "По-новому" });
  expect(await read("implement")).toMatchObject({
    state: "known",
    stage: { name: "implement", purpose: "По-старому" },
    isSame: false,
  });
});

// Scenario: ui/stage-window / Сменился другой этап
test("Папка этапа в двух коммитах одинакова, хотя соседний этап изменился", async () => {
  const before = { specify: "Описать по-старому", implement: "Сделать" };
  const { read } = openClone(before, { specify: "Описать по-новому", implement: "Сделать" });
  expect(await read("implement")).toMatchObject({ state: "known", isSame: true });
  expect(await read("specify")).toMatchObject({ state: "known", isSame: false });
});

// Scenario: ui/stage-window / Этап добавили после взятия задачи
test("Этапа в названном коммите нет: закон прочитан, а этапа в ответе нет", async () => {
  const { read } = openClone({ specify: "Описать" }, { specify: "Описать", implement: "Сделать" });
  expect(await read("implement")).toEqual({ state: "known", stage: null, isSame: false });
});

// Scenario: ui/stage-window / Закон задачи вместо закона для новых задач
test("Коммита выбранной строки больше нет в клоне: приложение называет это причиной", async () => {
  const { read } = openClone({ implement: "Сделать" }, { implement: "Сделать" });
  expect(await read("implement", "d".repeat(40))).toEqual({
    state: "unknown",
    trouble: { reason: "commitMissing" },
  });
});

// Scenario: ui/stage-window / Закон задачи вместо закона для новых задач
test("Название этапа с переводом строки не называет Git лишний объект", async () => {
  const { read } = openClone({ implement: "Сделать" }, { implement: "Сделать" });
  expect(await read("implement\nHEAD")).toEqual({ state: "known", stage: null, isSame: false });
});

// Scenario: ui/stage-window / Закон задачи вместо закона для новых задач
test("Клон фабрики не выбран: приложение не читает и называет причину", async () => {
  const { stages } = openClone({ implement: "Сделать" }, { implement: "Сделать" });
  stages.followFactories([{ factory: bakery, executable: { clone: null } }]);
  const wish = {
    factory: bakery,
    commit: "d".repeat(40),
    stage: "implement",
    comparedTo: "d".repeat(40),
  };
  expect(await stages.read(wish)).toEqual({
    state: "unknown",
    trouble: { reason: "cloneNotChosen" },
  });
});
