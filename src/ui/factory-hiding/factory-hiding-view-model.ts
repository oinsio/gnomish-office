import type { TFunction } from "i18next";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  type Factory,
  type FactoryList,
  HiddenKind,
  type HiddenRecord,
  hiddenRecordKey,
} from "../../observation/contract.ts";
import { type HidingAnswer, HidingOutcome } from "../../observation/hiding-contract.ts";
import { compareNames } from "../../shared/alphabet.ts";
import { describeFactory } from "../factory-names.ts";
import { type NoAnswer, noAnswer, type OfficeRequests } from "../office-requests.ts";

type HidingRequests = Pick<OfficeRequests, "hide" | "reveal">;

type FactoryHidingSettings = {
  /** Списка нет, пока приложение ничего не прислало. */
  list: FactoryList | undefined;
  isConnected: boolean;
  requests: HidingRequests;
};

/** Кнопка «Скрыть» или «Вернуть» и причина, по которой её последнее нажатие не помогло. */
export type HidingButton = {
  text: string;
  /** Полное название действия. По нему кнопки различает программа чтения с экрана. */
  label: string;
  /** Действия нет, пока скрывать и возвращать нельзя. */
  act: (() => void) | undefined;
  refusalText: string | undefined;
};

type NamedRecord = { id: string; name: string; kindText: string; button: HidingButton };
type RecordList = { title: string; records: NamedRecord[] };

export type FactoryHidingModel = {
  /** Что сейчас скрыто или возвращено. Каждое сообщение это новый объект. */
  announcement: { text: string } | undefined;
  hintText: string | undefined;
  brokenFileText: string | undefined;
  neverStarted: RecordList | undefined;
  hidden: RecordList | undefined;
  /** Кнопка «Скрыть» у найденной фабрики. */
  hideFactory: (factory: Factory) => HidingButton;
};

type Failure = Exclude<HidingAnswer | NoAnswer, { outcome: typeof HidingOutcome.accepted }>;

function describeRefusal(answer: Failure, t: TFunction): string {
  switch (answer.outcome) {
    case HidingOutcome.refused:
      return t(`hiding.refusal.${answer.reason}`);
    case HidingOutcome.notSaved:
      return t("hiding.refusal.notSaved", { file: answer.file });
    case HidingOutcome.fileBroken:
      return t("hiding.fileBroken", { file: answer.file });
    case noAnswer:
      return t("hiding.refusal.noAnswer");
  }
}

const shortName = (record: HiddenRecord) =>
  record.kind === HiddenKind.factory ? describeFactory(record) : record.project;

/** Имя записи. Папку фабрик называем, только если это не место по умолчанию. */
function nameRecord(record: HiddenRecord, defaultHome: string | undefined): string {
  const name = shortName(record);
  return record.home === defaultHome ? name : `${name} · ${record.home}`;
}

const languageChange = "languageChanged";

/** Просьбы скрыть и вернуть, их итог и последний отказ. */
function useHidingRequests() {
  const { t, i18n } = useTranslation();
  const [announcement, setAnnouncement] = useState<{ text: string }>();
  const [refusal, setRefusal] = useState<{ id: string; answer: Failure }>();
  /** О каких записях приложение ещё не ответило. */
  const unanswered = useRef(new Set<string>());

  // Объявление на новом языке программа чтения с экрана прочла бы ещё раз, хотя ничего не случилось.
  useEffect(() => {
    const forgetAnnouncement = () => setAnnouncement(undefined);
    i18n.on(languageChange, forgetAnnouncement);
    return () => i18n.off(languageChange, forgetAnnouncement);
  }, [i18n]);

  /** Пока приложение отвечает о записи, новое нажатие у неё ничего не делает. */
  async function ask(
    record: HiddenRecord,
    request: HidingRequests["hide"],
    /** Вызывается после ответа и берёт текст на языке, который выбран к этому времени. */
    describeDone: () => string,
  ): Promise<void> {
    const id = hiddenRecordKey(record);
    if (unanswered.current.has(id)) return;
    unanswered.current.add(id);
    const answer = await request(record);
    unanswered.current.delete(id);
    if (answer.outcome === HidingOutcome.accepted) {
      setRefusal(undefined);
      setAnnouncement({ text: describeDone() });
    } else {
      setRefusal({ id, answer });
    }
  }

  const refusalOf = (record: HiddenRecord) =>
    refusal?.id === hiddenRecordKey(record) ? describeRefusal(refusal.answer, t) : undefined;
  return { announcement, ask, refusalOf };
}

// Requirement: ui/factory-hiding / Кнопка «Скрыть»
// Requirement: ui/factory-hiding / Список скрытого
// Requirement: ui/factory-hiding / Отказ при скрытии на странице
/** Что человек может скрыть и что он уже скрыл. */
export function useFactoryHiding(settings: FactoryHidingSettings): FactoryHidingModel {
  const { list, isConnected, requests } = settings;
  const { t, i18n } = useTranslation();
  const { announcement, ask, refusalOf } = useHidingRequests();
  const file = list?.brokenHiddenFile;
  const isChangeable = isConnected && !file;
  const defaultHome = list?.searchPlaces.find(({ isDefault }) => isDefault)?.home;

  function hideButton(record: HiddenRecord): HidingButton {
    const name = shortName(record);
    const hide = () =>
      void ask(record, requests.hide, () => i18n.t(`hiding.${record.kind}.hidden`, { name }));
    return {
      text: t("hiding.hide"),
      label: t(`hiding.${record.kind}.hide`, { name }),
      act: isChangeable ? hide : undefined,
      refusalText: refusalOf(record),
    };
  }

  function revealButton(record: HiddenRecord): HidingButton {
    const name = shortName(record);
    const reveal = () =>
      void ask(record, requests.reveal, () => i18n.t(`hiding.${record.kind}.revealed`, { name }));
    return {
      text: t("hiding.reveal"),
      label: t(`hiding.${record.kind}.reveal`, { name }),
      act: isChangeable ? reveal : undefined,
      refusalText: refusalOf(record),
    };
  }

  function listRecords(
    title: string,
    records: readonly HiddenRecord[],
    buttonOf: (record: HiddenRecord) => HidingButton,
  ): RecordList | undefined {
    if (records.length === 0) return undefined;
    const named = records.map((record) => ({
      id: hiddenRecordKey(record),
      name: nameRecord(record, defaultHome),
      kindText: t(`hiding.${record.kind}.kind`),
      button: buttonOf(record),
    }));
    return { title, records: named.sort((first, second) => compareNames(first.name, second.name)) };
  }

  const neverStarted = (list?.neverStartedProjects ?? []).map((project) => ({
    kind: HiddenKind.project,
    ...project,
  }));
  return {
    announcement,
    hintText: list && !isConnected ? t("connection.neededForHiding") : undefined,
    brokenFileText: file ? t("hiding.fileBroken", { file }) : undefined,
    neverStarted: listRecords(t("hiding.neverStarted"), neverStarted, hideButton),
    hidden: listRecords(t("hiding.hidden"), list?.hidden ?? [], revealButton),
    hideFactory: (factory) => hideButton({ kind: HiddenKind.factory, ...factory }),
  };
}
