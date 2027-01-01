import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

/** Создаёт папки и пустые файлы. Путь, который кончается на `/`, становится папкой. */
export function createPaths(root: string, paths: readonly string[]): void {
  for (const path of paths) {
    const full = join(root, path);
    mkdirSync(path.endsWith("/") ? full : dirname(full), { recursive: true });
    if (!path.endsWith("/")) writeFileSync(full, "");
  }
}

/** Новая временная папка. На macOS путь к ней проходит через ссылку, поэтому сразу раскрываем его. */
export function createTemporaryFolder(paths: readonly string[] = []) {
  const path = realpathSync(mkdtempSync(join(tmpdir(), "gnomish-office-")));
  createPaths(path, paths);
  // Остановленное приложение могло запустить программу, которая ещё пишет в папку. Поэтому сорванное
  // удаление повторяем. Паузу короче секунды Node пропускает.
  const remove = () =>
    rmSync(path, { recursive: true, force: true, maxRetries: 2, retryDelay: 1000 });
  return { path, remove };
}
