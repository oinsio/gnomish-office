import { useTranslation } from "react-i18next";
import {
  type FactoryDetails,
  type FactoryExecutable,
  type FactoryList,
  factoryKey,
} from "../../observation/contract.ts";
import { type NamedFactory, nameFactories } from "../factory-names.ts";

type FactoriesSectionSettings = {
  /** Списка нет, пока приложение ничего не прислало. */
  list: FactoryList | undefined;
  details: FactoryDetails | undefined;
  isConnected: boolean;
  /** Что человек только что скрыл или вернул. */
  announcement: { text: string } | undefined;
};

export type FactoriesSectionModel = {
  title: string;
  announcement: { text: string } | undefined;
  noneFoundText: string | undefined;
  brokenFileText: string | undefined;
  hintText: string | undefined;
  factories: { named: NamedFactory; executable: FactoryExecutable }[];
  /** Без связи и с испорченным файлом настройки только показываем. */
  isChangeable: boolean;
};

// Requirement: ui/factory-executable-settings / Раздел «Фабрики»
/** Раздел настроек, где человек говорит, с какими клонами и исполняемыми файлами работают фабрики. */
export function useFactoriesSection(settings: FactoriesSectionSettings): FactoriesSectionModel {
  const { list, details, isConnected, announcement } = settings;
  const { t } = useTranslation();
  const file = details?.brokenExecutablesFile;
  const executables = new Map(
    details?.factories.map(({ factory, executable }) => [factoryKey(factory), executable]),
  );
  return {
    title: t("executables.title"),
    announcement,
    noneFoundText: list?.factories.length === 0 ? t("factory.noneFound") : undefined,
    brokenFileText: file ? t("executables.fileBroken", { file }) : undefined,
    hintText: list && !isConnected ? t("connection.neededForExecutables") : undefined,
    factories: nameFactories(list?.factories ?? []).flatMap((named) => {
      const executable = executables.get(named.id);
      return executable ? [{ named, executable }] : [];
    }),
    isChangeable: isConnected && !file,
  };
}
