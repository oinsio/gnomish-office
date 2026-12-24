import { expect, test } from "vitest";
import { defaultFactoryHome } from "./default-home.ts";

// Scenario: observation/search-places / Обычная папка
test.each([["GNOMISH_HOME пуста", ""]])("Обычная папка: %s", (_case, value) => {
  expect(defaultFactoryHome(value, "/Users/anna")).toBe("/Users/anna/.gnomish");
});
