import { parseDocument } from "yaml";

/** Правило без начала и перечень файлов, при работе с которыми агент его загружает. */
export type RuleStart = {
  /** `null`, если правило загружается всегда. */
  loadedWith: string[] | null;
  text: string;
};

/**
 * Начало правила между строками `---` и текст после него. Например:
 * ---
 * paths: "tests/**"
 * ---
 * Текст правила
 */
const startAndText = /^---[ \t]*\r?\n((?:[\s\S]*?\r?\n)?)---[ \t]*(?:\r?\n|$)([\s\S]*)$/;

const isFields = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/** Перечень из поля `paths`. Его нет, если поле записано не строкой и не списком строк. */
function listPaths(written: unknown): string[] | undefined {
  const paths = typeof written === "string" ? [written] : (written ?? []);
  if (!Array.isArray(paths) || !paths.every((path) => typeof path === "string")) return undefined;
  return paths.filter((path) => path !== "");
}

/** Поля начала. Их нет, если начало записано с ошибкой. Пустое начало полей не называет. */
function readFields(start: string): Record<string, unknown> | undefined {
  const document = parseDocument(start);
  if (document.errors.length > 0) return undefined;
  const fields: unknown = document.toJS() ?? {};
  return isFields(fields) ? fields : undefined;
}

// Requirement: observation/shared-instructions / Условное правило
/** Отделяет начало правила. Правило с испорченным началом загружается всегда и остаётся целым. */
export function readRuleStart(written: string): RuleStart {
  const whole = { loadedWith: null, text: written };
  const [, start, text] = startAndText.exec(written) ?? [];
  if (start === undefined || text === undefined) return whole;
  const fields = readFields(start);
  const paths = fields && listPaths(fields.paths);
  if (!paths) return whole;
  return { loadedWith: paths.length > 0 ? paths : null, text };
}
