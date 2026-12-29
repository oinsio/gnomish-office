import { z } from "zod";

/** Почему из Git клона ничего не прочитать, что бы приложение в нём ни искало. */
export const GitTrouble = {
  noRepository: "noRepository",
  gitFailed: "gitFailed",
  gitMissing: "gitMissing",
  gitSilent: "gitSilent",
} as const;

export const gitTroubleSchemas = [
  z.object({ reason: z.literal(GitTrouble.noRepository), path: z.string() }),
  z.object({ reason: z.literal(GitTrouble.gitFailed), message: z.string() }),
  z.object({ reason: z.literal(GitTrouble.gitMissing) }),
  z.object({ reason: z.literal(GitTrouble.gitSilent) }),
] as const;
export type GitTrouble = z.infer<(typeof gitTroubleSchemas)[number]>;
