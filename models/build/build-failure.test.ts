import { expect, test } from "vitest";
import { BuildFailure, BuildStep, runStep } from "./build-failure.ts";

/** Отказ шага, в котором описание бросило `thrown`. */
const failureAfter = (thrown: unknown) =>
  runStep("girl", BuildStep.paint, () => {
    throw thrown;
  }).catch((error: unknown) => error);

test("ошибка описания называет модель и шаг и хранит свою причину", async () => {
  const thrown = new Error("нет кости hips");
  const failure = await failureAfter(thrown);
  expect(failure).toEqual(
    new BuildFailure("Модель girl, шаг «краска»: нет кости hips. Исправь описание модели"),
  );
  expect(failure).toHaveProperty("cause", thrown);
});

test("описание бросило не ошибку, а текст", async () => {
  expect(await failureAfter("нет цвета")).toHaveProperty(
    "message",
    "Модель girl, шаг «краска»: нет цвета. Исправь описание модели",
  );
});

test("готовый отказ сборки проходит без изменений", async () => {
  const failure = new BuildFailure("Chromium не запустился");
  expect(await failureAfter(failure)).toBe(failure);
});
