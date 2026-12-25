import type { Place, Report } from "./problem.ts";

/** Что стоит под комментарием. */
export const Below = {
  activeTest: "activeTest",
  disabledTest: "disabledTest",
  other: "other",
} as const;
type Below = (typeof Below)[keyof typeof Below];

/** Комментарий, который называет сценарий или требование. */
export type LinkComment = Place & {
  kind: "Scenario" | "Requirement";
  capability: string;
  name: string;
  below: Below;
};

/** Всё, что похоже на комментарий со связью, например `//scenario : app/launch`. */
const linkLike = /^\s*\/\/\s*(?:scenario|requirement)\s*:/i;
/** Например: `// Scenario: workshop/stop-reason / Гном просит помощи` */
const linkComment = /^\s*\/\/ (Scenario|Requirement): (\S+) \/ (\S.*)$/;
/** Например: `test("…`, `it.each([` или `test.each<string>([` */
const activeTest = /^\s*(?:test|it)(?:\.each)?[(<`]/;
/** Например: `test.skip("…` */
const disabledTest = /^\s*(?:test|it)\.(?:skip|todo)\b/;

function whatIsBelow(following: string[]): Below {
  const line = following.find((text) => text.trim() !== "" && !linkLike.test(text)) ?? "";
  if (activeTest.test(line)) return Below.activeTest;
  return disabledTest.test(line) ? Below.disabledTest : Below.other;
}

/** Возможности, требования которых помечены этими комментариями. */
export const markedCapabilities = (comments: LinkComment[]): string[] =>
  comments.filter(({ kind }) => kind === "Requirement").map(({ capability }) => capability);

/** Читает комментарии со связями из файла с кодом или тестами. */
export function readLinkComments(file: string, text: string, report: Report): LinkComment[] {
  const lines = text.split("\n");
  return lines.flatMap((text, index) => {
    if (!linkLike.test(text)) return [];
    const place = { file, line: index + 1 };
    const [, kind, capability, name] = text.trimEnd().match(linkComment) ?? [];
    if (!capability || !name) {
      report({
        ...place,
        message: `Не понимаю комментарий «${text.trim()}».`,
        advice:
          "Запиши его так: `// Scenario: app/launch / Обычный запуск` или `// Requirement: app/launch / Запуск одной командой`",
      });
      return [];
    }
    const below = whatIsBelow(lines.slice(index + 1));
    return { ...place, kind: kind as LinkComment["kind"], capability, name, below };
  });
}
