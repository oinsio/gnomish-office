import { late } from "../folder-reading/deadline.ts";
import { limitReading } from "../folder-reading/limited-reading.ts";
import { GitTrouble } from "../git-contract.ts";
import { gitLimitMs } from "./git-run.ts";

export type HasRepository = (clone: string) => Promise<boolean>;

/** Узнаёт, почему из клона нельзя читать. Если можно, причины нет. */
export function createRepositoryCheck(hasRepository: HasRepository) {
  const findRepository = limitReading(hasRepository, gitLimitMs);

  return async (clone: string): Promise<GitTrouble | undefined> => {
    const isPresent = await findRepository(clone);
    if (isPresent === late) return { reason: GitTrouble.gitSilent };
    return isPresent ? undefined : { reason: GitTrouble.noRepository, path: clone };
  };
}
