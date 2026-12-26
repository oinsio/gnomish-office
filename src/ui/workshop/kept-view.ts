import { useState } from "react";
import { type Factory, factoryKey } from "../../observation/contract.ts";
import { applySavedView, type CameraView, cameraViewSchema } from "../../scene/camera-view.ts";
import type { Hall } from "../../scene/workshop-plan.ts";
import { readPreference, savePreference } from "../preferences/preferences.ts";

const readViews = () => readPreference("camera-views") ?? {};

// Requirement: scene/camera / Сохранённый вид не читается
/** Вид, с которого начнётся цех этой фабрики. Негодный вид считается отсутствующим. */
function readView(factory: Factory, hall: Hall): CameraView | undefined {
  const saved = cameraViewSchema.safeParse(readViews()[factoryKey(factory)]).data;
  return applySavedView(saved, hall);
}

// Requirement: scene/camera / Цех помнит вид
function saveView(factory: Factory, hall: Hall, view: CameraView | undefined) {
  const { [factoryKey(factory)]: _previous, ...others } = readViews();
  const own = view && { [factoryKey(factory)]: { hall, ...view } };
  savePreference("camera-views", { ...others, ...own });
}

export type KeptView = {
  initial: CameraView | undefined;
  /** Показывает ли камера обзор. */
  isOverview: boolean;
  keep: (view: CameraView | undefined, hall: Hall) => void;
};

/** Вид на цех одной фабрики. Обзор не хранится, потому что он и так показан без сохранённого вида. */
export function useKeptView(factory: Factory, hall: Hall): KeptView {
  const [initial] = useState(() => readView(factory, hall));
  const [isOverview, setIsOverview] = useState(!initial);

  function keep(view: CameraView | undefined, shownHall: Hall) {
    setIsOverview(!view);
    saveView(factory, shownHall, view);
  }
  return { initial, isOverview, keep };
}
