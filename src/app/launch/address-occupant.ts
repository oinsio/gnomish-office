import { get } from "node:http";
import { text } from "node:stream/consumers";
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
export async function findOccupant(port: number): Promise<Occupant> {
  try {
    const answer = await askHealth(port);
    return answer === healthAnswer ? Occupant.office : Occupant.otherProgram;
  } catch (error) {
    return isPortFree(error) ? Occupant.nobody : Occupant.otherProgram;
  }
}

function askHealth(port: number): Promise<string> {
  const { promise, resolve, reject } = Promise.withResolvers<string>();
  const request = get({
    host: ownHost,
    port,
    path: ApiAddress.health,
    signal: AbortSignal.timeout(answerLimitMs),
  });
  request.on("response", (response) => text(response).then(resolve, reject));
  request.on("error", reject);
  return promise;
}

/** Система отказывает в подключении, когда порт никто не слушает. */
const isPortFree = (error: unknown) =>
  error instanceof Error && "code" in error && error.code === connectionRefused;
