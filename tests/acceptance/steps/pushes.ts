import { expect } from "@playwright/test";
import type { CheckedProject } from "../../fixtures/checked-project.ts";
import { runGit } from "../../fixtures/run-in-project.ts";
import { branchName } from "../../fixtures/shared-repository.ts";
import { Given, Then, When } from "../scenario-test.ts";

/** Последний коммит ветки на компьютере агента. */
const localCommit = (project: CheckedProject, branch: string) =>
  runGit(project.root, "rev-parse", branch);

Given("ветка уже отправлена", ({ checkedProject }) => {
  const { exitCode, output } = checkedProject.shared.push();
  expect(exitCode, output).toBe(0);
});

Given("в хранилище есть ветка {value} с другим коммитом", ({ checkedProject }, branch: string) => {
  checkedProject.history.otherBranches.push(branch);
});

When("агент отправляет ветку", ({ checkedProject, lastCheck }) => {
  Object.assign(lastCheck, checkedProject.shared.push());
});

When("агент отправляет ветку {value}", ({ checkedProject, lastCheck }, branch: string) => {
  Object.assign(lastCheck, checkedProject.shared.push([branch]));
});

When("агент удаляет ветку из общего хранилища", ({ checkedProject, lastCheck }) => {
  Object.assign(lastCheck, checkedProject.shared.push(["--delete", branchName]));
});

Then("ветка отправлена", ({ checkedProject, lastCheck }) => {
  expect(lastCheck.exitCode, lastCheck.output).toBe(0);
  expect(checkedProject.shared.commitOf(branchName)).toBe(localCommit(checkedProject, branchName));
});

Then("ветка {value} отправлена", ({ checkedProject, lastCheck }, branch: string) => {
  expect(lastCheck.exitCode, lastCheck.output).toBe(0);
  expect(checkedProject.shared.commitOf(branch)).toBe(localCommit(checkedProject, branch));
});

Then("ветка не отправлена", ({ checkedProject, lastCheck }) => {
  expect(lastCheck.exitCode).not.toBe(0);
  expect(checkedProject.shared.commitOf(branchName)).toBe("");
});

Then("в общем хранилище этой ветки нет", ({ checkedProject, lastCheck }) => {
  expect(lastCheck.exitCode, lastCheck.output).toBe(0);
  expect(checkedProject.shared.commitOf(branchName)).toBe("");
});
