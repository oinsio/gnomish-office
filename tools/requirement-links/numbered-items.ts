import { isListItem, visibleText } from "../scenarios/visible-text.ts";
import type { Place, Report } from "./problem.ts";

/** Запись с номером из предложения или из `domain.md`. */
export type NumberedItem = Place & {
  /** Например, `NFR-PE1`. */
  id: string;
  /** Например, `NFR-PE`. */
  prefix: string;
  text: string;
};

/** Например: `- **FR1** (G1) Карточка показывает причину остановки.` */
const proposalItem = /^- \*\*(([A-Z]+(?:-[A-Z]+)?)[1-9]\d*)\*\* (.+)$/;
/** Например: `| BR1 | Гном звонит один раз | Путь задачи |` */
const ruleRow = /^\| ((BR)[1-9]\d*) \| (.+) \|$/;

const proposalSections = new Set([
  "Для кого",
  "Цели",
  "Чего не делаем",
  "Требования",
  "Открытые вопросы",
]);
const rulesSection = "Правила, которые верны всегда";

type Line = Place & { text: string; section: string };

/** Строки документа. Разделом считается ближайший заголовок нужного уровня. */
function linesOf(file: string, text: string, sectionHeading: RegExp): Line[] {
  let section = "";
  return visibleText(text)
    .split("\n")
    .map((line, index) => {
      section = line.match(sectionHeading)?.[1] ?? section;
      return { file, line: index + 1, text: line, section };
    });
}

function readItems(lines: Line[], form: RegExp, example: string, report: Report): NumberedItem[] {
  return lines.flatMap(({ file, line, text }) => {
    const [, id, prefix, rest] = text.match(form) ?? [];
    if (id && prefix && rest) return { file, line, id, prefix, text: rest };
    report({
      file,
      line,
      message: `Не понимаю строку «${text.trim()}».`,
      advice: `Запиши её так: \`${example}\``,
    });
    return [];
  });
}

/** Цели, требования и другие пункты предложения. */
export function readProposal(file: string, text: string, report: Report): NumberedItem[] {
  const items = linesOf(file, text, /^## (.+?)\s*$/).filter(
    ({ section, text: line }) => proposalSections.has(section) && isListItem(line),
  );
  return readItems(items, proposalItem, "- **FR1** (G1) Что делает приложение.", report);
}

/** Правила предметной области. Таблицы решений под заголовками третьего уровня сюда не входят. */
export function readRules(file: string, text: string, report: Report): NumberedItem[] {
  const table = linesOf(file, text, /^##+ (.+?)\s*$/).filter(
    ({ section, text: line }) => section === rulesSection && line.trim().startsWith("|"),
  );
  const [, , ...rows] = table;
  return readItems(rows, ruleRow, "| BR1 | Правило | Агрегат |", report);
}
