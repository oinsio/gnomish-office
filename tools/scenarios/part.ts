/** Часть сценариев, например вторая из четырёх. Каждую часть GitHub выполняет на своём сервере. */
export type Part = { number: number; total: number };

/** Например: `2/4`. */
const writtenPart = /^(\d+)\/(\d+)$/;

/** Читает, какую часть назвали. Если не назвали никакую, сценарии не делятся. */
export function readPart(text: string | undefined): Part | undefined {
  if (text === undefined) return undefined;
  const [, number = 0, total = 0] = (text.match(writtenPart) ?? []).map(Number);
  if (number < 1 || number > total) {
    throw new Error(`Не понимаю часть ${text}. Напиши номер и число частей, например 2/4`);
  }
  return { number, total };
}

// Requirement: tooling/check-layers / Сценарии по частям
/**
 * Раздаёт список частям по очереди. Соседи по списку похожи по времени, поэтому части получаются
 * почти равными.
 */
export const takePart = <Item>(all: readonly Item[], { number, total }: Part): Item[] =>
  all.filter((_, index) => index % total === number - 1);
