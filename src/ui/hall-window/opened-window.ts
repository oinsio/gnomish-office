import { useState } from "react";
import type { HallThing } from "../../scene/thing-choice.ts";

// Requirement: ui/task-card / Окно карточки
// Requirement: ui/stage-window / Окно этапа
/**
 * Предмет зала, окно которого открыто: куб открывает карточку задачи, а подпись участка окно этапа.
 * Он один, поэтому двух окон сразу не бывает.
 */
export function useOpenedWindow() {
  const [opened, setOpened] = useState<HallThing>();
  return { opened, open: setOpened, close: () => setOpened(undefined) };
}
