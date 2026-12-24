import type { z } from "zod";
import { folderViewSchema, placeChangeSchema } from "../../observation/contract.ts";
import type { ValueOf } from "../../shared/named-values.ts";
import { type NoAnswer, noAnswer, type OfficeRequests } from "../../ui/office-requests.ts";
import { ContentType, HttpHeader, HttpMethod } from "../http.ts";
import { ApiAddress, folderPathParameter } from "../office-address.ts";

const answerLimitMs = 5000;

async function ask<Answer>(
  schema: z.ZodType<Answer>,
  address: string,
  options: RequestInit = {},
): Promise<Answer | NoAnswer> {
  try {
    const response = await fetch(address, {
      ...options,
      signal: AbortSignal.timeout(answerLimitMs),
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

const changePlaces = (method: ValueOf<typeof HttpMethod>) => (path: string) =>
  ask(placeChangeSchema, ApiAddress.searchPlaces, {
    method,
    headers: { [HttpHeader.contentType]: ContentType.json },
    body: JSON.stringify({ path }),
  });

/** Просьбы страницы к приложению. */
export const requests: OfficeRequests = {
  addPlace: changePlaces(HttpMethod.post),
  removePlace: changePlaces(HttpMethod.delete),
  openFolder: (path) => ask(folderViewSchema, folderAddress(path)),
};
