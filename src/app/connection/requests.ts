import type { z } from "zod";
import { folderViewSchema, placeChangeSchema } from "../../observation/contract.ts";
import type { NoAnswer, OfficeRequests } from "../../ui/office-requests.ts";

const answerLimit = 5000;

async function ask<Answer>(
  schema: z.ZodType<Answer>,
  address: string,
  options: RequestInit = {},
): Promise<Answer | NoAnswer> {
  try {
    const response = await fetch(address, { ...options, signal: AbortSignal.timeout(answerLimit) });
    return schema.parse(await response.json());
  } catch {
    // Связи нет, диск завис или ответ не разобрать. Человеку во всех случаях нужно попробовать ещё раз.
    return { outcome: "noAnswer" };
  }
}

const changePlaces = (method: "POST" | "DELETE") => (path: string) =>
  ask(placeChangeSchema, "/api/search-places", {
    method,
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ path }),
  });

/** Просьбы страницы к приложению. */
export const requests: OfficeRequests = {
  addPlace: changePlaces("POST"),
  removePlace: changePlaces("DELETE"),
  openFolder: (path) =>
    ask(
      folderViewSchema,
      path === undefined ? "/api/folders" : `/api/folders?path=${encodeURIComponent(path)}`,
    ),
};
