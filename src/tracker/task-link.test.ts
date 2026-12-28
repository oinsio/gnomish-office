import { expect, test } from "vitest";
import { linkToTask } from "./task-link.ts";

// Scenario: tracker/task-link / Ссылка на задачу в GitHub
test.each([
  ["github:anna/bakery#155", "https://github.com/anna/bakery/issues/155"],
  ["github:anna/my.shop-2#7", "https://github.com/anna/my.shop-2/issues/7"],
  ["github:git.firma.ru/anna/bakery#155", "https://git.firma.ru/anna/bakery/issues/155"],
  ["github:anna/bakery#0", "https://github.com/anna/bakery/issues/0"],
  ["github:anna/bakery#123456789012", "https://github.com/anna/bakery/issues/123456789012"],
])("Ссылка на задачу в GitHub: %s", (taskId, address) => {
  expect(linkToTask(taskId)).toEqual({ outcome: "linked", address });
});

// Scenario: tracker/task-link / Ссылки нет
test.each([
  "jira:SHOP-12",
  "github:anna/bakery",
  "github:anna/bakery#12a",
  "github:anna#155",
  "github:a/b/c/d#155",
  "github:anna/bakery#155?x=1",
  "155",
  "",
  "GitHub:anna/bakery#155",
  "github:an na/bakery#155",
  "github:anna?/bakery#155",
  "github:anna/bakery#155#156",
  "github:anna/bakery#-5",
  "github:anna/bakery#",
  "github:javascript:alert(1)/anna/bakery#155",
  "github:human@git.firma.ru/anna/bakery#155",
  "github:../anna/bakery#155",
  "github:anna/..#155",
  "x github:anna/bakery#155",
  "github:anna/bakery#155\n",
])("Ссылки нет: %j", (taskId) => {
  expect(linkToTask(taskId)).toEqual({ outcome: "unfamiliarId" });
});
