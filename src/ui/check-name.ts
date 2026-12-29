import type { TFunction } from "i18next";
import type { Check } from "../workshop/pipeline.ts";

/** Вид проверки и имя, которое дала ей фабрика. Ничего нет, если вид незнаком и имени нет. */
export function describeCheckKind(
  { kind, givenName }: Pick<Check, "kind" | "givenName">,
  t: TFunction,
): string | undefined {
  const words = [kind && t(`pipeline.kind.${kind}`), givenName];
  return words.filter(Boolean).join(" ") || undefined;
}

/** Проверку без названия называем видом и именем, которое дала ей фабрика. */
export const nameCheck = (check: Check, t: TFunction): string | undefined =>
  check.label ?? describeCheckKind(check, t);
