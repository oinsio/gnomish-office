import type { z } from "zod";

const fullName = (name: string) => `gnomish-office.${name}`;

/** Прежний выбор человека в этом браузере. Негодное и недоступное значение считается отсутствующим. */
export function readStoredChoice<Choice>(
  name: string,
  schema: z.ZodType<Choice>,
): Choice | undefined {
  try {
    return schema.safeParse(JSON.parse(localStorage.getItem(fullName(name)) ?? "null")).data;
  } catch {
    // Браузер запретил хранить данные или в них не JSON. Выбор начнётся заново.
    return undefined;
  }
}

export function storeChoice(name: string, choice: unknown): void {
  try {
    localStorage.setItem(fullName(name), JSON.stringify(choice));
  } catch {
    // Браузер запретил хранить данные. Выбор действует, пока страница открыта.
  }
}
