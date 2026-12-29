import { z } from "zod";
import type { ValueOf } from "../shared/named-values.ts";
import { factorySchema, Knowledge } from "./contract.ts";

/** Почему коммит закона задачи неизвестен. */
export const TaskLawTrouble = {
  documentsUnread: "documentsUnread",
  baseNotNamed: "baseNotNamed",
  baseIsTag: "baseIsTag",
  historyTooShort: "historyTooShort",
} as const;
export type TaskLawTrouble = ValueOf<typeof TaskLawTrouble>;

const commitSchema = z.string().regex(/^(?:[0-9a-f]{40}|[0-9a-f]{64})$/);

export const taskLawSchema = z.discriminatedUnion("state", [
  z.object({ state: z.literal(Knowledge.known), commit: commitSchema }),
  z.object({ state: z.literal(Knowledge.unknown), reason: z.enum(TaskLawTrouble) }),
]);
/** Коммит закона нынешнего подхода задачи или причина, по которой он неизвестен. */
export type TaskLaw = z.infer<typeof taskLawSchema>;

/**
 * Переключатель закона, открытый на странице. Если окно открыто из карточки, названа её задача:
 * приложение узнаёт и её закон, даже когда она ждёт человека.
 */
export const openLawSwitchSchema = z.object({
  factory: factorySchema,
  taskId: z.string().nullable(),
});
export type OpenLawSwitch = z.infer<typeof openLawSwitchSchema>;

/**
 * Законы задач в работе у фабрик, окно этапа которых открыто, и задач, из карточек которых оно
 * открыто. Задачи, коммит которой ещё узнаётся, в списке нет.
 */
export const taskLawsSchema = z.array(
  z.object({
    factory: factorySchema,
    tasks: z.array(z.object({ taskId: z.string(), law: taskLawSchema })),
    /** Коммиты закона этих задач от нового к старому. Дата `null`, если коммита нет в клоне. */
    commits: z.array(z.object({ commit: commitSchema, committedAt: z.iso.datetime().nullable() })),
  }),
);
export type TaskLaws = z.infer<typeof taskLawsSchema>;
