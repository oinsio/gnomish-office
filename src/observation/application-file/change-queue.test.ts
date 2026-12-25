import { expect, test } from "vitest";
import { createChangeQueue } from "./change-queue.ts";

test("Второе изменение начинается, когда кончилось первое", async () => {
  const inTurn = createChangeQueue();
  const events: string[] = [];
  const first = Promise.withResolvers<void>();
  const changes = [
    inTurn(async () => {
      await first.promise;
      events.push("первое кончилось");
    }),
    inTurn(async () => events.push("второе началось")),
  ];
  first.resolve();
  await Promise.all(changes);
  expect(events).toEqual(["первое кончилось", "второе началось"]);
});

test("Первое изменение кончилось сбоем: о нём узнаёт тот, кто просил, а второе выполнено", async () => {
  const inTurn = createChangeQueue();
  const first = inTurn(() => Promise.reject(new Error("диск отключён")));
  const second = inTurn(async () => "готово");
  await expect(first).rejects.toThrow("диск отключён");
  expect(await second).toBe("готово");
});
