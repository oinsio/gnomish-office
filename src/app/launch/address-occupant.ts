import { get } from "node:http";

/** По этому ответу второй запуск узнаёт, что приложение уже работает. */
export const healthAnswer = JSON.stringify({ application: "gnomish-office" });

const answerLimit = 2000;

export type Occupant = "nobody" | "gnomish-office" | "other";

// Requirement: app/launch / Занятый адрес
/** Кто отвечает на этом порту. Молчание дольше двух секунд значит, что там другая программа. */
export function findOccupant(port: number): Promise<Occupant> {
  const { promise, resolve } = Promise.withResolvers<Occupant>();
  const request = get({
    host: "127.0.0.1",
    port,
    path: "/api/health",
    signal: AbortSignal.timeout(answerLimit),
  });
  request.on("error", (error) => {
    resolve("code" in error && error.code === "ECONNREFUSED" ? "nobody" : "other");
  });
  request.on("response", (response) => {
    let answer = "";
    response.setEncoding("utf8");
    response.on("data", (chunk) => {
      answer += chunk;
    });
    response.on("end", () => resolve(answer === healthAnswer ? "gnomish-office" : "other"));
    response.on("error", () => resolve("other"));
  });
  return promise;
}
