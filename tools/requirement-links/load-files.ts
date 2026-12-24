import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import type { Problem } from "./problem.ts";
import { codeFolders } from "./project.ts";

const documents = { folder: "openspec", form: /\.(md|yaml)$/ };
/** Папки проекта и файлы в них, в которых записаны связи. */
const places = [documents, ...codeFolders.map((folder) => ({ folder, form: /\.[cm]?[jt]sx?$/ }))];
/** Здесь лежат образцы, в которых связи нарушены нарочно. */
const samples = "tests/fixtures/";

const missingDocuments: Problem = {
  file: documents.folder,
  line: 1,
  message: `Папки ${documents.folder} нет, поэтому проверять нечего.`,
  advice: "Запусти проверку в корне проекта.",
};

function describeFailure(root: string, path: string, error: NodeJS.ErrnoException): Problem {
  return {
    file: relative(root, error.path ?? path),
    line: 1,
    message: `Не удалось прочитать: ${error.code ?? error.message}.`,
    advice: "Верни право на чтение и запусти проверку снова. До этого связи не сверяются.",
  };
}

// Requirement: tooling/requirement-links / Сбой не выглядит успехом
/** Читает файлы, в которых записаны связи, и называет те, которые прочитать не удалось. */
export function loadFiles(root: string) {
  const files = new Map<string, string>();
  const unreadable: Problem[] = [];

  function attempt<Result>(path: string, read: (path: string) => Result): Result | undefined {
    try {
      return read(path);
    } catch (error) {
      unreadable.push(describeFailure(root, path, error as NodeJS.ErrnoException));
      return undefined;
    }
  }

  for (const { folder, form } of places.filter(({ folder }) => existsSync(join(root, folder)))) {
    const list = (path: string) => readdirSync(path, { recursive: true, encoding: "utf8" });
    const paths = (attempt(join(root, folder), list) ?? []).map((path) => `${folder}/${path}`);
    for (const path of paths.filter((path) => form.test(path) && !path.startsWith(samples))) {
      const text = attempt(join(root, path), (full) => readFileSync(full, "utf8"));
      if (text !== undefined) files.set(path, text);
    }
  }
  if (!existsSync(join(root, documents.folder))) unreadable.push(missingDocuments);
  return { files, unreadable };
}
