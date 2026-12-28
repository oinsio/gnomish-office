import { expect, test } from "vitest";
import { nameTaskBranch } from "./task-branch.ts";

// Scenario: observation/task-documents / Название ветки по идентификатору
test.each([
  ["github:anna/bakery#155", "gnomish/github-anna-bakery-155"],
  ["github:git.firma.ru/anna/bakery#7", "gnomish/github-git.firma.ru-anna-bakery-7"],
  ["jira:SHOP 12//x", "gnomish/jira-SHOP-12-x"],
  [".github:anna/bakery#155.", "gnomish/github-anna-bakery-155"],
  ["abc-1.2_x", "gnomish/abc-1.2_x"],
  ["a###b", "gnomish/a-b"],
  [".#a#.", "gnomish/a"],
  ["задача#5", "gnomish/5"],
])("Название ветки по идентификатору: %s", (taskId, branch) => {
  expect(nameTaskBranch(taskId)).toBe(branch);
});

// Scenario: observation/task-documents / Идентификатор похож на ключ команды
test.each([
  ["--upload-pack=touch /tmp/x", "gnomish/upload-pack-touch-tmp-x"],
  ["a\nb", "gnomish/a-b"],
])("Идентификатор похож на ключ команды: %j", (taskId, branch) => {
  expect(nameTaskBranch(taskId)).toBe(branch);
});

// Scenario: observation/task-documents / Из идентификатора не получается название ветки
test.each(["###", "github:anna/bakery.lock", "", ".-.-", ".."])(
  "Из идентификатора не получается название ветки: %j",
  (taskId) => {
    expect(nameTaskBranch(taskId)).toBeUndefined();
  },
);
