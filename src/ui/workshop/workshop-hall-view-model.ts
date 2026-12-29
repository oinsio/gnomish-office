import type { RefCallback } from "react";
import { useTranslation } from "react-i18next";
import type { Factory } from "../../observation/contract.ts";
import type { LabelPoint, SceneAccess } from "../../scene/scene-access.ts";
import { translateSetText } from "../interface-texts.ts";
import { useKeptView } from "./kept-view.ts";
import { SceneState, useOpenedScene } from "./opened-scene.ts";
import { findSituation, type TaskNews } from "./shown-situation.ts";
import { useStaging } from "./shown-staging.ts";
import { useSteady } from "./steady-value.ts";
import { describeNotices, describeTasks, type ShownTasks, type TaskLine } from "./task-lines.ts";
import { describeWorkshop, type WorkshopDescription } from "./workshop-description.ts";
import { type OrderSettings, useSceneOrder } from "./workshop-order.ts";

/** Строка описания цеха. Строка о задаче открывает её карточку. */
export type HallLine = {
  key: string;
  text: string;
  task:
    | {
        choose: () => void;
        /** Выбор с клавиатуры встал на строку. */
        focus: () => void;
        /** Выбор с клавиатуры ушёл со строки. */
        blur: () => void;
      }
    | undefined;
};

export type WorkshopHallModel = {
  /** Элемент страницы, который заполняет сцена. */
  place: RefCallback<HTMLElement>;
  waitingText: string | undefined;
  failureText: string | undefined;
  /** Задачи, о которых говорит зал. Их нет, если фабрика остановлена. */
  shownTasks: ShownTasks | undefined;
  /** Всё, что видно, когда сцена открыта. */
  shown:
    | {
        labels: { text: string; point: LabelPoint | undefined }[];
        overview: { text: string; isShown: boolean; show: () => void };
        description: WorkshopDescription;
        /** Задачи и гномы словами. Их нет, если состояние фабрики не позволяет их показывать. */
        tasks: { title: string; lines: HallLine[] };
        /** Строки поверх цеха о том, чего в нём не показать. */
        notices: HallLine[];
        sign: { phrase: string; status: string } | undefined;
      }
    | undefined;
};

type WorkshopHallSettings = OrderSettings &
  TaskNews & {
    factory: Factory;
    scene: SceneAccess;
    /** Человек выбрал задачу: щёлкнул по её кубу или нажал её строку. */
    chooseTask: (taskNumber: string) => void;
    /** Открыта ли карточка какой-нибудь задачи. */
    isCardOpen: boolean;
  };

/**
 * Ключ строки о задаче не меняется вместе с текстом, поэтому выбор с клавиатуры остаётся на ней.
 */
function toHallLine(
  { text, taskNumber }: TaskLine,
  chooseTask: (taskNumber: string) => void,
  focusOnTask: ((taskNumber: string | undefined) => void) | undefined,
): HallLine {
  if (taskNumber === undefined) return { key: text, text, task: undefined };
  return {
    key: taskNumber,
    text,
    task: {
      choose: () => chooseTask(taskNumber),
      focus: () => focusOnTask?.(taskNumber),
      blur: () => focusOnTask?.(undefined),
    },
  };
}

// Requirement: scene/workshop-hall / Модели не загрузились
/** Зал открытого цеха: сцена, подписи участков и описание словами. */
export function useWorkshopHall(settings: WorkshopHallSettings): WorkshopHallModel {
  const { factory, scene: access, look, modelSet } = settings;
  const { t, i18n } = useTranslation();
  const order = useSceneOrder(settings);
  const { hall } = order.plan;
  const situation = useSteady(findSituation(settings, factory, settings.known));
  const staging = useStaging(situation, order.plan);
  const { initial, isOverview, keep } = useKeptView(factory, hall);
  const { place, opened, labelPoints } = useOpenedScene({
    access,
    order,
    staging,
    view: initial,
    keepView: (view) => keep(view, hall),
    chance: settings.chance,
    chooseTask: settings.chooseTask,
    isCardOpen: settings.isCardOpen,
  });
  const focusOnTask = opened.state === SceneState.shown ? opened.scene.focusOnTask : undefined;

  const describeLine = (line: TaskLine) => toHallLine(line, settings.chooseTask, focusOnTask);
  const shownTasks = situation && staging ? { situation, staging } : undefined;
  const setName = translateSetText(i18n, modelSet.code, "name");
  const description = describeWorkshop(order, { setName, accentColor: look["accent-color"] }, t);
  return {
    place,
    shownTasks,
    waitingText: opened.state === SceneState.loading ? t("workshop.opening") : undefined,
    failureText: opened.state === SceneState.failed ? t("workshop.obstacle.noModels") : undefined,
    shown:
      opened.state === SceneState.shown
        ? {
            labels: description.stations.map((text, index) => ({
              text,
              point: labelPoints[index],
            })),
            overview: {
              text: t("workshop.overview"),
              isShown: isOverview,
              show: opened.scene.showOverview,
            },
            description,
            tasks: {
              title: t("workshop.task.list"),
              lines: shownTasks ? describeTasks(shownTasks, t).map(describeLine) : [],
            },
            notices: situation ? describeNotices(situation, t).map(describeLine) : [],
            sign: order.sign,
          }
        : undefined,
  };
}
