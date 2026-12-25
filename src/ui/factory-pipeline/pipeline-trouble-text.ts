import type { TFunction } from "i18next";
import type { Factory } from "../../observation/contract.ts";
import { PipelineTrouble } from "../../observation/pipeline-contract.ts";
import { describeFactory } from "../factory-names.ts";

/** Почему этапы неизвестны. О клоне уже сказано рядом с его выбором, поэтому второй раз не говорим. */
export function describePipelineTrouble(
  trouble: PipelineTrouble,
  factory: Factory,
  t: TFunction,
): string | undefined {
  const name = describeFactory(factory);
  switch (trouble.reason) {
    case PipelineTrouble.noClones:
    case PipelineTrouble.cloneNotChosen:
      return undefined;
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
