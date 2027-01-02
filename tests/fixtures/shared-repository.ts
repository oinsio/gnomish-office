import { mkdirSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import type { ProjectChecks } from "./project-checks.ts";
import { runGit } from "./run-in-project.ts";

/** Отдельная ветка, в которой работает агент. */
export const branchName = "change";

type LocalProject = { root: string; checks: ProjectChecks; writeToDisk: () => void };

/**
 * Общее хранилище, в которое агент отправляет ветки. Оно лежит рядом с пробным проектом. Git проекта
 * запускает перед отправкой ту же программу, что и наш.
 */
export function createSharedRepository(
  folder: string,
  { root, checks, writeToDisk }: LocalProject,
) {
  const path = join(folder, "shared.git");
  const refusal = join(path, "hooks/pre-receive");
  let isConnected = false;

  /** Создаёт хранилище с веткой `main`. Проверку подключает потом, чтобы она на это не тратилась. */
  function connect() {
    if (isConnected) return;
    isConnected = true;
    writeToDisk();
    runGit(folder, "init", "--quiet", "--bare", path);
    runGit(root, "remote", "add", "origin", path);
    const main = runGit(root, "for-each-ref", "--format=%(refname)", "refs/heads/main");
    if (main) runGit(root, "push", "--quiet", "origin", main);
    // Проверка перед коммитом здесь не нужна, поэтому остальные программы Git не подключаем.
    const hooks = join(folder, "hooks");
    mkdirSync(hooks);
    symlinkSync(resolve(".githooks/pre-push"), join(hooks, "pre-push"));
    runGit(root, "config", "core.hooksPath", hooks);
  }

  /** Отправляет ветку и говорит, что ответил Git вместе с проверкой. */
  function push(words: string[] = [branchName], extra: NodeJS.ProcessEnv = {}) {
    connect();
    return checks.callGit(["push", "origin", ...words], extra);
  }

  /** Коммит ветки в общем хранилище. Если ветки там нет, ответ пустой. */
  const commitOf = (branch: string) =>
    runGit(path, "for-each-ref", "--format=%(objectname)", `refs/heads/${branch}`);

  /** Кто-то другой записал в эту ветку свой коммит. */
  function commitByOther(branch: string) {
    connect();
    const commit = addCommit(path, "main");
    runGit(path, "update-ref", `refs/heads/${branch}`, commit);
  }

  /** Хранилище отказывает, когда проверка на компьютере агента уже прошла. Так бывает и при обрыве связи. */
  function refusePushes() {
    connect();
    writeFileSync(refusal, "#!/bin/sh\nexit 1\n", { mode: 0o755 });
  }
  const acceptPushes = () => rmSync(refusal);

  return { connect, push, commitOf, commitByOther, refusePushes, acceptPushes };
}

/** Создаёт в хранилище коммит поверх ветки, не трогая файлы на диске. */
export const addCommit = (repository: string, parent: string) =>
  runGit(repository, "commit-tree", `${parent}^{tree}`, "-p", parent, "-m", "Другая работа");
