import type { RefCallback } from "react";
import { useTranslation } from "react-i18next";
import type { Factory } from "../../observation/contract.ts";
import type { SceneAccess } from "../../scene/scene-access.ts";
import { type HallThing, ThingKind } from "../../scene/thing-choice.ts";
import { translateSetText } from "../interface-texts.ts";
import { useKeptView } from "./kept-view.ts";
import { SceneState, useOpenedScene } from "./opened-scene.ts";
import { findSituation, type TaskNews } from "./shown-situation.ts";
import { useStaging } from "./shown-staging.ts";
import { labelStation } from "./station-label.ts";
import { useSteady } from "./steady-value.ts";
import { describeNotices, describeTasks, type ShownTasks, type TaskLine } from "./task-lines.ts";
import {
  describeOutlined,
  describeWorkshop,
  type WorkshopDescription,
} from "./workshop-description.ts";
import { type OrderSettings, useSceneOrder } from "./workshop-order.ts";

/** Строка описания цеха. Строка о задаче открывает её карточку, а подпись участка окно этапа. */
export type HallLine = {
  key: string;
  text: string;
  thing:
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
        overview: { text: string; isShown: boolean; show: () => void };
        description: WorkshopDescription;
        /** Участки в порядке этапов. */
        stations: HallLine[];
        /** Какой предмет зала обведён. */
        outlined: string | undefined;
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
    /** Человек выбрал задачу или этап: щёлкнул по предмету зала или нажал его строку. */
    choose: (thing: HallThing) => void;
    /** Открыто ли окно поверх зала. */
    isWindowOpen: boolean;
  };

type Aim = (thing: HallThing | undefined) => void;

/** Строки, которые открывают окна. `focusOn` нет, пока сцена не открыта. */
function createHallLines(choose: (thing: HallThing) => void, focusOn: Aim | undefined) {
  /** Ключ строки не меняется вместе с текстом, поэтому выбор с клавиатуры остаётся на ней. */
  const toThingLine = (text: string, thing: HallThing): HallLine => ({
    key: thing.name,
    text,
    thing: {
      choose: () => choose(thing),
      focus: () => focusOn?.(thing),
      blur: () => focusOn?.(undefined),
    },
  });

  const toTaskLine = ({ text, taskNumber }: TaskLine): HallLine =>
    taskNumber === undefined
      ? { key: text, text, thing: undefined }
      : toThingLine(text, { kind: ThingKind.cube, name: taskNumber });

  return { toThingLine, toTaskLine };
}

// Requirement: scene/workshop-hall / Модели не загрузились
/** Зал открытого цеха: сцена, подписи участков и описание словами. */
export function useWorkshopHall(settings: WorkshopHallSettings): WorkshopHallModel {
  const { factory, scene: access, look, modelSet, choose } = settings;
  const { t, i18n } = useTranslation();
  const order = useSceneOrder(settings);
  const { hall } = order.plan;
  const situation = useSteady(findSituation(settings, factory, settings.known));
  const staging = useStaging(situation, order.plan);
  const { initial, isOverview, keep } = useKeptView(factory, hall);
  const { place, opened, outlined } = useOpenedScene({
    access,
    order,
    staging,
    view: initial,
    keepView: (view) => keep(view, hall),
    chance: settings.chance,
    choose,
    isWindowOpen: settings.isWindowOpen,
  });
  const focusOn = opened.state === SceneState.shown ? opened.scene.focusOn : undefined;

  const { toThingLine, toTaskLine } = createHallLines(choose, focusOn);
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
            overview: {
              text: t("workshop.overview"),
              isShown: isOverview,
              show: opened.scene.showOverview,
            },
            description,
            stations: order.plan.stations.map(({ name }, index) =>
              toThingLine(labelStation(name, index), {
                kind: ThingKind.stationLabel,
                name,
              }),
            ),
            outlined: describeOutlined(outlined, order, t),
            tasks: {
              title: t("workshop.task.list"),
              lines: shownTasks ? describeTasks(shownTasks, t).map(toTaskLine) : [],
            },
            notices: situation ? describeNotices(situation, t).map(toTaskLine) : [],
            sign: order.sign,
          }
        : undefined,
  };
}
