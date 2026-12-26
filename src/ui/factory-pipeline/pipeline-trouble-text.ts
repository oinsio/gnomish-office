import type { TFunction } from "i18next";
import type { Factory } from "../../observation/contract.ts";
import { PipelineTrouble } from "../../observation/pipeline-contract.ts";
import { describeFactory } from "../factory-names.ts";

/** Почему этапы неизвестны. */
export function describePipelineTrouble(
  trouble: PipelineTrouble,
  factory: Factory,
  t: TFunction,
): string {
  const name = describeFactory(factory);
  switch (trouble.reason) {
    case PipelineTrouble.noClones:
      return t("awaiting.trouble.noClones", { project: factory.project });
    case PipelineTrouble.cloneNotChosen:
      return t("awaiting.trouble.cloneNotChosen", { name });
    case PipelineTrouble.noRepository:
      return t("pipeline.trouble.noRepository", { path: trouble.path });
    case PipelineTrouble.branchMissing:
      return t("pipeline.trouble.branchMissing", { name, branch: trouble.branch });
    case PipelineTrouble.brokenFile:
      return t("pipeline.trouble.brokenFile", { name, file: trouble.file });
    case PipelineTrouble.unfamiliarFormat:
      return t("pipeline.trouble.unfamiliarFormat", { name, version: trouble.version });
    case PipelineTrouble.gitMissing:
      return t("pipeline.trouble.gitMissing");
    case PipelineTrouble.mainBranchUnknown:
    case PipelineTrouble.noPipeline:
    case PipelineTrouble.unnamedFormat:
    case PipelineTrouble.gitFailed:
    case PipelineTrouble.gitSilent:
      return t(`pipeline.trouble.${trouble.reason}`, { name });
  }
}

/** О клоне раздел «Фабрики» говорит рядом с его выбором, поэтому рядом с этапами причину не повторяет. */
export const isAboutClone = ({ reason }: PipelineTrouble): boolean =>
  reason === PipelineTrouble.noClones || reason === PipelineTrouble.cloneNotChosen;
