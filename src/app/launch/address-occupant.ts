import { get } from "node:http";
import type { ValueOf } from "../../shared/named-values.ts";
import { ApiAddress, ownHost } from "../office-address.ts";

/** По этому ответу второй запуск узнаёт, что приложение уже работает. */
export const healthAnswer = JSON.stringify({ application: "gnomish-office" });

const answerLimitMs = 2000;
const connectionRefused = "ECONNREFUSED";

export const Occupant = {
  nobody: "nobody",
  office: "gnomish-office",
  otherProgram: "otherProgram",
} as const;
export type Occupant = ValueOf<typeof Occupant>;

// Requirement: app/launch / Занятый адрес
/** Кто отвечает на этом порту. Молчание дольше двух секунд значит, что там другая программа. */
export function findOccupant(port: number): Promise<Occupant> {
  const { promise, resolve } = Promise.withResolvers<Occupant>();
  const request = get({
    host: ownHost,
    port,
    path: ApiAddress.health,
    signal: AbortSignal.timeout(answerLimitMs),
  });
  request.on("error", (error) => {
    const isPortFree = "code" in error && error.code === connectionRefused;
    resolve(isPortFree ? Occupant.nobody : Occupant.otherProgram);
  });
  request.on("response", (response) => {
    let answer = "";
    response.setEncoding("utf8");
    response.on("data", (chunk) => {
      answer += chunk;
    });
    response.on("end", () =>
      resolve(answer === healthAnswer ? Occupant.office : Occupant.otherProgram),
    );
    response.on("error", () => resolve(Occupant.otherProgram));
  });
  return promise;
}
