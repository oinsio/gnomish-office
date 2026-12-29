import { z } from "zod";
import {
  executableChangeSchema,
  type Factory,
  folderViewSchema,
  placeChangeSchema,
  refreshAnswerSchema,
} from "../../observation/contract.ts";
import type { OpenTask } from "../../observation/documents-contract.ts";
import { hidingAnswerSchema } from "../../observation/hiding-contract.ts";
import {
  lawFileSchema,
  lawStageSchema,
  type OpenStage,
  sharedInstructionsSchema,
} from "../../observation/law-contract.ts";
import { intervalAnswerSchema } from "../../observation/pipeline-contract.ts";
import type { OpenLawSwitch } from "../../observation/task-law-contract.ts";
import type { ValueOf } from "../../shared/named-values.ts";
import { type NoAnswer, noAnswer, type OfficeRequests } from "../../ui/office-requests.ts";
import { ContentType, HttpHeader, HttpMethod } from "../http.ts";
import { ApiAddress, folderPathParameter } from "../office-address.ts";

const answerLimitMs = 5000;
/** Приложение само ждёт Git до 30 секунд и потом называет причину. */
const lawAnswerLimitMs = 35_000;

async function ask<Answer>(
  schema: z.ZodType<Answer>,
  address: string,
  { limitMs = answerLimitMs, ...options }: RequestInit & { limitMs?: number } = {},
): Promise<Answer | NoAnswer> {
  try {
    const response = await fetch(address, {
      ...options,
      signal: AbortSignal.timeout(limitMs),
    });
    return schema.parse(await response.json());
  } catch {
    // Связи нет, диск завис или ответ не разобрать. Человеку во всех случаях нужно попробовать ещё раз.
    return { outcome: noAnswer };
  }
}

function folderAddress(path?: string) {
  if (!path) return ApiAddress.folders;
  return `${ApiAddress.folders}?${new URLSearchParams({ [folderPathParameter]: path })}`;
}

type SendingOptions = { method?: ValueOf<typeof HttpMethod>; limitMs?: number };

/** Просьба, которая что-то меняет. Другой сайт такую отправить не может, потому что в ней JSON. */
const send = <Answer>(
  schema: z.ZodType<Answer>,
  address: string,
  wish: object,
  { method = HttpMethod.post, limitMs }: SendingOptions = {},
) =>
  ask(schema, address, {
    method,
    ...(limitMs && { limitMs }),
    headers: { [HttpHeader.contentType]: ContentType.json },
    body: JSON.stringify(wish),
  });

/** Называет приложению фабрику, которая открыта на странице с этим подключением. */
export const sendOpenFactory = (connection: string, factory: Factory | undefined) =>
  send(z.object({}), ApiAddress.openFactory, { connection, factory: factory ?? null });

/** Называет приложению задачу, карточка которой открыта на странице с этим подключением. */
export const sendOpenTask = (connection: string, task: OpenTask | undefined) =>
  send(z.object({}), ApiAddress.openTask, { connection, task: task ?? null });

/** Называет приложению этап, окно которого открыто на странице с этим подключением. */
export const sendOpenStage = (connection: string, stage: OpenStage | undefined) =>
  send(z.object({}), ApiAddress.openStage, { connection, stage: stage ?? null });

/** Называет приложению переключатель закона, который показывает окно этапа. */
export const sendOpenLawSwitch = (connection: string, open: OpenLawSwitch | undefined) =>
  send(z.object({}), ApiAddress.openLawSwitch, { connection, open: open ?? null });

/** О чём страница сообщает приложению сама, когда на ней что-то открыто. */
type OpenReports = "showFactory" | "showTask" | "showStage" | "showLawSwitch";

/** Просьбы страницы к приложению. */
export const requests: Omit<OfficeRequests, OpenReports> = {
  addPlace: (path) => send(placeChangeSchema, ApiAddress.searchPlaces, { path }),
  removePlace: (path) =>
    send(placeChangeSchema, ApiAddress.searchPlaces, { path }, { method: HttpMethod.delete }),
  openFolder: (path) => ask(folderViewSchema, folderAddress(path)),
  chooseClone: (factory, clone) =>
    send(executableChangeSchema, ApiAddress.factoryClone, { factory, clone }),
  choosePath: (factory, path) =>
    send(executableChangeSchema, ApiAddress.factoryExecutable, { factory, path }),
  hide: (record) => send(hidingAnswerSchema, ApiAddress.hidden, record),
  reveal: (record) =>
    send(hidingAnswerSchema, ApiAddress.hidden, record, { method: HttpMethod.delete }),
  setCheckInterval: (seconds) => send(intervalAnswerSchema, ApiAddress.checkInterval, { seconds }),
  readLawFile: (wish) =>
    send(lawFileSchema, ApiAddress.lawFile, wish, { limitMs: lawAnswerLimitMs }),
  readSharedInstructions: (wish) =>
    send(sharedInstructionsSchema, ApiAddress.sharedInstructions, wish, {
      limitMs: lawAnswerLimitMs,
    }),
  readLawStage: (wish) =>
    send(lawStageSchema, ApiAddress.lawStage, wish, { limitMs: lawAnswerLimitMs }),
  refreshAwaiting: (factory) => send(refreshAnswerSchema, ApiAddress.awaitingTasks, { factory }),
};
