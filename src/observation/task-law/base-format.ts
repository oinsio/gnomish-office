import { z } from "zod";
import type { DocumentTrouble } from "../documents-contract.ts";
import { isTrouble } from "../git/git-trouble.ts";
import { readDocument } from "../task-documents/document-format.ts";
import { taskDocument } from "../task-documents/task-format.ts";
import { BaseKind, type TaskBase } from "./law-commit.ts";

/** Полный номер коммита. Номер из одних нулей фабрика пишет, когда коммита нет. */
const namedCommit = /^(?!0+$)(?:[0-9a-f]{40}|[0-9a-f]{64})$/;

/** Сведение, которого в документе может не быть или которое записано незнакомым словом. */
const optional = <Content>(schema: z.ZodType<Content>) =>
  schema
    .nullish()
    .catch(null)
    .transform((content) => content ?? null);

const baseSchema = z.object({
  baseCommit: optional(z.string().regex(namedCommit)),
  baseRef: optional(z.string()),
  baseKind: optional(z.enum(BaseKind)),
});

/** База задачи из её документа. `undefined`, если документ её не называет. */
export function translateBase(written: string | undefined): TaskBase | undefined | DocumentTrouble {
  const named = readDocument(taskDocument, written, baseSchema);
  if (isTrouble(named)) return named;
  const { baseCommit, baseRef, baseKind } = named;
  return baseCommit === null ? undefined : { ref: baseRef, kind: baseKind, commit: baseCommit };
}
