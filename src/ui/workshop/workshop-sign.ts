import { useState } from "react";
import { useTranslation } from "react-i18next";
import { FactoryStatus, type StatusReport } from "../../observation/contract.ts";
import type { ModelSet } from "../../scene/model-sets.ts";
import type { SignStatus, SignTexts } from "../../scene/scene-order.ts";
import { choosePhrase } from "../../scene/sign-phrase.ts";
import type { Chance } from "../../shared/chance.ts";
import { translateSetText } from "../interface-texts.ts";

type SignSettings = {
  /** Состояния нет, пока приложение не прочитало файлы фабрики. */
  report: StatusReport | undefined;
  modelSet: ModelSet;
  chance: Chance;
};

// Requirement: scene/status-sign / Когда висит вывеска
const findSignStatus = (report: StatusReport | undefined): SignStatus | undefined =>
  !report || report.status === FactoryStatus.running ? undefined : report.status;

// Requirement: scene/status-sign / Вывеска следит за состоянием
/** Две строки вывески. Фраза выбирается заново, только когда сменилось состояние или набор. */
export function useWorkshopSign({ report, modelSet, chance }: SignSettings): SignTexts | undefined {
  const { t, i18n } = useTranslation();
  const status = findSignStatus(report);
  const choose = () => ({
    status,
    code: modelSet.code,
    /** Номера нет, пока вывеска не висит. */
    number: status && choosePhrase(modelSet.texts.en.phrases[status] ?? {}, chance),
  });
  const [chosen, setChosen] = useState(choose);
  if (chosen.status !== status || chosen.code !== modelSet.code) setChosen(choose());

  if (!status || chosen.number === undefined) return undefined;
  return {
    phrase: translateSetText(i18n, modelSet.code, `phrases.${status}.${chosen.number}`),
    status: t(`status.${status}`),
  };
}
