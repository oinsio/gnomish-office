import type { IncomingMessage, ServerResponse } from "node:http";
import { text } from "node:stream/consumers";
import { z } from "zod";
import { factorySchema, hiddenRecordSchema } from "../observation/contract.ts";
import { openTaskSchema } from "../observation/documents-contract.ts";
import {
  lawFileWishSchema,
  lawStageWishSchema,
  openStageSchema,
  sharedInstructionsWishSchema,
} from "../observation/law-contract.ts";
import type { Observation, OpenPage } from "../observation/observation.ts";
import { openLawSwitchSchema } from "../observation/task-law-contract.ts";
import { streamEvents } from "./connection/event-stream.ts";
import type { PageConnections } from "./connection/page-connections.ts";
import { CacheControl, ContentType, HttpHeader, HttpMethod, HttpStatus } from "./http.ts";
import { healthAnswer } from "./launch/address-occupant.ts";
import { ApiAddress, folderPathParameter, officeAddress } from "./office-address.ts";

/** К чему обращаются просьбы страницы. */
export type Office = { observation: Observation; connections: PageConnections };

type RequestHandler = (
  office: Office,
  request: IncomingMessage,
  response: ServerResponse,
) => void | Promise<void>;

/** Порт здесь не важен: из адреса нужны только путь и параметры. */
const readUrl = ({ url = "" }: IncomingMessage) => new URL(url, officeAddress(0));

/** Просьба из тела запроса. Если тело не похоже на неё, возвращает `undefined`. */
function readWish<Wish>(schema: z.ZodType<Wish>, body: string): Wish | undefined {
  try {
    return schema.parse(JSON.parse(body));
  } catch {
    return undefined;
  }
}

function sendJson(response: ServerResponse, json: string) {
  response.writeHead(HttpStatus.ok, {
    [HttpHeader.contentType]: ContentType.json,
    [HttpHeader.cacheControl]: CacheControl.never,
  });
  response.end(json);
}

/** Отвечает на просьбу, которая описана в теле запроса схемой `schema`. */
const answerWish =
  <Wish>(
    schema: z.ZodType<Wish>,
    fulfil: (office: Office, wish: Wish) => unknown,
  ): RequestHandler =>
  async (office, request, response) => {
    const wish = readWish(schema, await text(request));
    if (wish === undefined) response.writeHead(HttpStatus.badRequest).end();
    else sendJson(response, JSON.stringify(await fulfil(office, wish)));
  };

const placeWishSchema = z.object({ path: z.string() });
const openFactoryWishSchema = z.object({
  connection: z.string(),
  /** `null`, если на странице не открыта ни одна фабрика. */
  factory: factorySchema.nullable(),
});
const openTaskWishSchema = z.object({
  connection: z.string(),
  /** `null`, если на странице не открыта ни одна карточка. */
  task: openTaskSchema.nullable(),
});
const openStageWishSchema = z.object({
  connection: z.string(),
  /** `null`, если на странице не открыто ни одно окно этапа. */
  stage: openStageSchema.nullable(),
});
const openLawSwitchWishSchema = z.object({
  connection: z.string(),
  /** `null`, если на странице не открыт ни один переключатель закона. */
  open: openLawSwitchSchema.nullable(),
});
const cloneWishSchema = z.object({ factory: factorySchema, clone: z.string() });
const executableWishSchema = z.object({ factory: factorySchema, path: z.string() });
/** Негодное значение доходит до правила, чтобы отказ был один и тот же. */
const intervalWishSchema = z.object({ seconds: z.unknown() });
const refreshWishSchema = z.object({ factory: factorySchema });

const answerFolder: RequestHandler = async ({ observation }, request, response) => {
  const path = readUrl(request).searchParams.get(folderPathParameter) ?? undefined;
  sendJson(response, JSON.stringify(await observation.openFolder(path)));
};

/** Запоминает, что открыто на странице, которая об этом сообщила. */
const noteOpened =
  <Wish extends { connection: string }>(note: (page: OpenPage, wish: Wish) => void) =>
  ({ connections }: Office, wish: Wish) => {
    const page = connections.find(wish.connection);
    // Страница могла закрыться, пока шла её просьба. Тогда говорить уже не о чем.
    if (page) note(page, wish);
    return {};
  };

// Requirement: observation/factory-executable / Менять клон и исполняемый файл можно только с этого компьютера
/** Всё, о чём страница может просить приложение. Новая просьба добавляется строкой здесь. */
const answers: Record<string, RequestHandler> = {
  [`${HttpMethod.get} ${ApiAddress.health}`]: (_office, _request, response) =>
    sendJson(response, healthAnswer),
  [`${HttpMethod.get} ${ApiAddress.events}`]: ({ observation, connections }, _request, response) =>
    streamEvents(observation, connections, response),
  [`${HttpMethod.get} ${ApiAddress.folders}`]: answerFolder,
  [`${HttpMethod.post} ${ApiAddress.searchPlaces}`]: answerWish(
    placeWishSchema,
    ({ observation }, { path }) => observation.addPlace(path),
  ),
  [`${HttpMethod.delete} ${ApiAddress.searchPlaces}`]: answerWish(
    placeWishSchema,
    ({ observation }, { path }) => observation.removePlace(path),
  ),
  [`${HttpMethod.post} ${ApiAddress.openFactory}`]: answerWish(
    openFactoryWishSchema,
    noteOpened((page, { factory }) => page.showFactory(factory ?? undefined)),
  ),
  [`${HttpMethod.post} ${ApiAddress.openTask}`]: answerWish(
    openTaskWishSchema,
    noteOpened((page, { task }) => page.showTask(task ?? undefined)),
  ),
  [`${HttpMethod.post} ${ApiAddress.openStage}`]: answerWish(
    openStageWishSchema,
    noteOpened((page, { stage }) => page.showStage(stage ?? undefined)),
  ),
  [`${HttpMethod.post} ${ApiAddress.openLawSwitch}`]: answerWish(
    openLawSwitchWishSchema,
    noteOpened((page, { open }) => page.showLawSwitch(open ?? undefined)),
  ),
  [`${HttpMethod.post} ${ApiAddress.lawFile}`]: answerWish(
    lawFileWishSchema,
    ({ observation }, wish) => observation.readLawFile(wish),
  ),
  [`${HttpMethod.post} ${ApiAddress.lawStage}`]: answerWish(
    lawStageWishSchema,
    ({ observation }, wish) => observation.readLawStage(wish),
  ),
  [`${HttpMethod.post} ${ApiAddress.sharedInstructions}`]: answerWish(
    sharedInstructionsWishSchema,
    ({ observation }, wish) => observation.readSharedInstructions(wish),
  ),
  [`${HttpMethod.post} ${ApiAddress.factoryClone}`]: answerWish(
    cloneWishSchema,
    ({ observation }, { factory, clone }) => observation.chooseClone(factory, clone),
  ),
  [`${HttpMethod.post} ${ApiAddress.factoryExecutable}`]: answerWish(
    executableWishSchema,
    ({ observation }, { factory, path }) => observation.choosePath(factory, path),
  ),
  // Скрыть и вернуть может любая страница приложения: скрытие ничего не запускает.
  [`${HttpMethod.post} ${ApiAddress.hidden}`]: answerWish(
    hiddenRecordSchema,
    ({ observation }, record) => observation.hide(record),
  ),
  [`${HttpMethod.delete} ${ApiAddress.hidden}`]: answerWish(
    hiddenRecordSchema,
    ({ observation }, record) => observation.reveal(record),
  ),
  [`${HttpMethod.post} ${ApiAddress.checkInterval}`]: answerWish(
    intervalWishSchema,
    ({ observation }, { seconds }) => observation.setCheckInterval(seconds),
  ),
  [`${HttpMethod.post} ${ApiAddress.awaitingTasks}`]: answerWish(
    refreshWishSchema,
    ({ observation }, { factory }) => observation.refreshAwaiting(factory),
  ),
};

/** Отвечает на просьбу страницы. */
export async function answerApi(
  office: Office,
  request: IncomingMessage,
  response: ServerResponse,
): Promise<void> {
  const answer = answers[`${request.method} ${readUrl(request).pathname}`];
  if (answer) await answer(office, request, response);
  else response.writeHead(HttpStatus.notFound).end();
}
