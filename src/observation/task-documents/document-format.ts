import { z } from "zod";
import { DocumentTrouble } from "../documents-contract.ts";
import { parseJson } from "../folder-reading/json-text.ts";

/** Номер формата, который приложение умеет читать. */
const familiarVersion = 1;

const versionSchema = z.object({ version: z.unknown().optional() });

// Requirement: observation/task-documents / Незнакомый формат документов
/** Документ знакомого формата, который подошёл под схему, или причина, по которой он неизвестен. */
export function readDocument<Content>(
  document: string,
  text: string | undefined,
  schema: z.ZodType<Content>,
): Content | DocumentTrouble {
  const broken: DocumentTrouble = { reason: DocumentTrouble.brokenDocument, document };
  const written = text === undefined ? undefined : parseJson(text);
  const named = versionSchema.safeParse(written).data;
  if (!named) return broken;
  if (named.version !== familiarVersion) {
    const version = JSON.stringify(named.version) ?? null;
    return { reason: DocumentTrouble.unfamiliarFormat, document, version };
  }
  return schema.safeParse(written).data ?? broken;
}

/** Сведение, которого в документе может не быть. */
export const optionalText = z
  .string()
  .nullish()
  .transform((text) => text ?? null);

/** Момент. Если записано что-то другое, момент неизвестен. */
export const optionalMoment = z.iso
  .datetime()
  .nullish()
  .catch(null)
  .transform((text) => text ?? null);
