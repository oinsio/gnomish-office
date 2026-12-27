import { expect, test } from "vitest";
import { z } from "zod";
import { stageWorkSchema } from "./contract.ts";

// Scenario: observation/factory-log / Вопрос гнома не попадает на страницу
test("В ходе этапа, который получает страница, нет ни одного поля со свободным текстом", () => {
  const schema = JSON.stringify(z.toJSONSchema(stageWorkSchema));
  const stringFields = schema.match(/\{"type":"string"[^}]*\}/g) ?? [];
  expect(stringFields.filter((field) => !field.includes('"enum"'))).toEqual([]);
  expect(stringFields.length).toBeGreaterThan(0);
});
