import type { DocumentTrouble } from "../documents-contract.ts";
import type { BranchRecord } from "../git/branch-history.ts";
import { fileIn } from "../git/git-objects.ts";
import type { GitRepository } from "../git/git-repository.ts";
import { isTrouble } from "../git/git-trouble.ts";
import type { GitTrouble } from "../git-contract.ts";
import { PipelineTrouble } from "../pipeline-contract.ts";
import { taskDocument } from "../task-documents/task-format.ts";
import { translateBase } from "./base-format.ts";
import { BaseKind, type TaskBase } from "./law-commit.ts";
import { isResumed } from "./task-runs.ts";

const taskPath = `.gnomish-task/${taskDocument}`;

/** Базовая ветка не сдвигалась, или знать о её сдвигах незачем. */
export const nothingMoved = { history: [], current: undefined };

const followsBranch = (base: TaskBase): base is TaskBase & { ref: string } =>
  base.kind === BaseKind.branch && base.ref !== null;

/** Документ задачи прочитан, но понять его нельзя. При отказе Git документа в руках нет. */
export const isBrokenDocument = (
  trouble: GitTrouble | DocumentTrouble,
): trouble is DocumentTrouble => "document" in trouble;

/** База задачи из её документа в этом коммите ветки задачи. `undefined`, если база не названа. */
export async function readBase(repository: GitRepository, tipCommit: string) {
  const taskFile = fileIn(tipCommit, taskPath);
  const texts = await repository.readAll([taskFile]);
  return isTrouble(texts) ? texts : translateBase(texts.get(taskFile));
}

/** История базовой ветки и коммит, на котором она стоит сейчас. Если ветки нет, истории тоже нет. */
async function readBaseBranch(repository: GitRepository, ref: string) {
  const current = await repository.findCommit(ref);
  if (isTrouble(current)) {
    return current.reason === PipelineTrouble.branchMissing ? nothingMoved : current;
  }
  const history = await repository.findMoves(ref);
  return isTrouble(history) ? history : { history, current };
}

/**
 * История базовой ветки, если знать её нужно: только после возврата задачи, базой которой служит
 * ветка. Записи ветки задачи говорят, был ли возврат.
 */
export async function readMovedBranch(
  repository: GitRepository,
  base: TaskBase,
  records: readonly BranchRecord[],
) {
  const isMoved = records.some(isResumed) && followsBranch(base);
  return isMoved ? readBaseBranch(repository, base.ref) : nothingMoved;
}
