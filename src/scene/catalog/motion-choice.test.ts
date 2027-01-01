import { describe, expect, test } from "vitest";
import type { Action } from "../roles.ts";
import type { ActorPassport } from "./model-passport.ts";
import { createMotionChoice } from "./motion-choice.ts";
import { hiddenParts } from "./part-switches.ts";

/** Случай, который отвечает этими числами по очереди. */
const chanceOf =
  (...numbers: number[]) =>
  () =>
    numbers.shift() ?? 0;

const tools: ActorPassport["motions"] = {
  walk: [{ motion: "Walk" }],
  workAtBench: [{ motion: "Hammer", part: "Mallet" }, { motion: "Screw" }, { motion: "Solder" }],
};

/** Показывает действие столько секунд кадрами по полсекунды и записывает движения. */
function playFor(
  choice: ReturnType<typeof createMotionChoice>,
  action: Action,
  seconds: number,
): (string | undefined)[] {
  return Array.from({ length: seconds * 2 }, () => choice.next(action, 0.5)?.motion);
}

describe("Несколько движений у действия", () => {
  // Scenario: scene/model-actions / Гном меняет инструмент
  test("Гном меняет инструмент", () => {
    const played = playFor(createMotionChoice(tools, chanceOf(0, 0.99)), "workAtBench", 8);
    expect(played.slice(0, 15)).toEqual(Array(15).fill("Hammer"));
    expect(played.slice(15)).toEqual(["Solder"]);
  });

  // Scenario: scene/model-actions / Гном меняет инструмент
  test("Движений два: они чередуются", () => {
    const motions = { stand: [{ motion: "Idle" }, { motion: "Yawn" }] };
    const played = playFor(createMotionChoice(motions, chanceOf(0, 0, 0, 0)), "stand", 30);
    expect([0, 15, 30, 45].map((frame) => played[frame])).toEqual(["Idle", "Yawn", "Idle", "Yawn"]);
  });

  // Scenario: scene/model-actions / Гном меняет инструмент
  test("Действие сменилось на шестой секунде и вернулось: отсчёт начинается заново", () => {
    const choice = createMotionChoice(tools, chanceOf(0, 0, 0, 0.99));
    playFor(choice, "workAtBench", 6);
    playFor(choice, "walk", 1);
    const played = playFor(choice, "workAtBench", 8);
    expect(played.slice(0, 15)).toEqual(Array(15).fill("Hammer"));
    expect(played[15]).toBe("Solder");
  });

  // Scenario: scene/model-actions / Гном меняет инструмент
  test("Два гнома работают рядом: выбор одного не зависит от выбора другого", () => {
    const first = createMotionChoice(tools, chanceOf(0));
    const second = createMotionChoice(tools, chanceOf(0.99));
    expect(first.next("workAtBench", 0.5)?.motion).toBe("Hammer");
    expect(second.next("workAtBench", 0.5)?.motion).toBe("Solder");
    expect(first.next("workAtBench", 0.5)?.motion).toBe("Hammer");
  });

  // Scenario: scene/model-actions / У действия одно движение
  test("У действия одно движение", () => {
    const motions = { workAtBench: [{ motion: "Interact" }] };
    const played = playFor(createMotionChoice(motions, chanceOf()), "workAtBench", 20);
    expect(new Set(played)).toEqual(new Set(["Interact"]));
  });
});

describe("Инструмент и недостающие движения", () => {
  // Scenario: scene/model-actions / Инструмент виден только во время работы
  test("Инструмент виден только во время работы", () => {
    const choice = createMotionChoice(tools, chanceOf(0, 0));
    expect(choice.next("walk", 1)).toEqual({ motion: "Walk" });
    expect(choice.next("workAtBench", 1)).toEqual({ motion: "Hammer", part: "Mallet" });
    expect(choice.next("walk", 1)).toEqual({ motion: "Walk" });
  });

  // Scenario: scene/model-actions / У модели нет движения для работы на полу
  test("У модели нет движения для работы на полу", () => {
    const motions = { ...tools, stand: [{ motion: "Idle" }] };
    const choice = createMotionChoice(motions, chanceOf());
    choice.next("workAtBench", 1);
    expect(choice.next("workOnFloor", 1)).toEqual({ motion: "Idle" });
  });

  // Scenario: scene/model-actions / Модель не умеет одобрять
  test("Модель не умеет одобрять", () => {
    expect(createMotionChoice({}, chanceOf()).next("approve", 1)).toBeUndefined();
    const motions = { stand: [{ motion: "Idle" }] };
    expect(createMotionChoice(motions, chanceOf()).next("approve", 1)).toEqual({ motion: "Idle" });
  });

  // Scenario: scene/model-actions / У модели нет ни одного движения
  test("У модели нет ни одного движения", () => {
    expect(createMotionChoice({}, chanceOf()).next("carryCube", 1)).toBeUndefined();
  });
});

describe("Сменные части", () => {
  const rightHand = ["Gnome_Hand-fist-r", "Gnome_Hand-open-r", "Gnome_Hand-thumb-r"];
  const thumb = { rightHand: "Gnome_Hand-thumb-r" };
  const open = { rightHand: "Gnome_Hand-open-r" };

  // Scenario: scene/model-actions / Ладони меняются вместе с движением
  test("Ладони меняются вместе с движением", () => {
    const choice = createMotionChoice(
      { stand: [{ motion: "Idle" }], approve: [{ motion: "Approve", parts: thumb }] },
      chanceOf(),
    );
    const shown = (["stand", "approve", "stand"] as const).map((action) => {
      const hidden = hiddenParts({ rightHand }, choice.next(action, 0.5));
      return rightHand.filter((part) => !hidden.includes(part));
    });
    expect(shown).toEqual([["Gnome_Hand-fist-r"], ["Gnome_Hand-thumb-r"], ["Gnome_Hand-fist-r"]]);
  });

  // Scenario: scene/model-actions / Ладони меняются вместе с движением
  test("Движение того же действия сменилось через 7,5 секунды: видна ладонь нового", () => {
    const motions = { workAtBench: [{ motion: "Hammer" }, { motion: "Screw", parts: open }] };
    const choice = createMotionChoice(motions, chanceOf(0, 0));
    const shown = Array.from({ length: 16 }, () => {
      const hidden = hiddenParts({ rightHand }, choice.next("workAtBench", 0.5));
      return rightHand.find((part) => !hidden.includes(part));
    });
    expect(shown).toEqual([...Array(15).fill("Gnome_Hand-fist-r"), "Gnome_Hand-open-r"]);
  });

  // Scenario: scene/model-actions / Движение не назвало группу
  test("Движение не назвало группу: видна первая часть", () => {
    const switches = { eyes: ["Gnome_Eyes", "Gnome_Lids"], rightHand };
    expect(hiddenParts(switches, { motion: "Walking_A", parts: thumb })).toEqual([
      "Gnome_Lids",
      "Gnome_Hand-fist-r",
      "Gnome_Hand-open-r",
    ]);
  });

  // Scenario: scene/model-actions / Движение не назвало группу
  test("Групп в паспорте нет: прятать нечего", () => {
    expect(hiddenParts({}, { motion: "Walking_A" })).toEqual([]);
  });

  // Scenario: scene/model-actions / У модели нет частей группы
  test("У действия нет движения: видны первые части групп", () => {
    expect(hiddenParts({ mouth: ["Gnome_Mouth", "Gnome_Grin"] }, undefined)).toEqual([
      "Gnome_Grin",
    ]);
  });
});
