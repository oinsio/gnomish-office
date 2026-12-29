import { useEffect } from "react";
import { isSameFactory } from "../../observation/contract.ts";
import type { LawText, OpenStage, StageLaws } from "../../observation/law-contract.ts";
import type { Stage } from "../../workshop/pipeline.ts";
import { useLastKnown } from "../last-known.ts";
import { useSteady } from "../workshop/steady-value.ts";

/** Файлы с текстами, которые называет файл этапа. */
export function listLawFiles({ instructionsPath, checks, arbiter }: Stage): string[] {
  const criteria = checks.map(({ judgement }) => judgement?.criteriaPath);
  const files = [instructionsPath, ...criteria, arbiter?.rulesPath];
  return [...new Set(files.filter((file) => typeof file === "string"))];
}

/** Пока окно открыто, приложение читает тексты его этапа. */
function useLawReading(shown: OpenStage, showStage: (stage: OpenStage | undefined) => void) {
  const steady = useSteady(shown);
  useEffect(() => {
    if (steady.files.length === 0) return undefined;
    showStage(steady);
    return () => showStage(undefined);
  }, [steady, showStage]);
}

/** Прочитанный текст по пути, которым его назвал файл этапа. Пока текст читается, его нет. */
export function useStageTexts(
  shown: OpenStage,
  laws: StageLaws | undefined,
  showStage: (stage: OpenStage | undefined) => void,
): (file: string) => LawText | undefined {
  useLawReading(shown, showStage);
  const isShown = ({ factory, stage, commit }: StageLaws[number]) =>
    stage === shown.stage && commit === shown.commit && isSameFactory(factory, shown.factory);
  const last = useLastKnown(laws?.find(isShown));
  const texts = last && isShown(last) ? last.texts : [];
  return (file) => texts.find((about) => about.file === file)?.text;
}
