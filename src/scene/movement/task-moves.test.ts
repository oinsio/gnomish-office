import { describe, expect, test } from "vitest";
import { openCrew } from "../../../tests/fixtures/crew-in-hall.ts";
import { atStation, foreignWaiting, ownWaiting } from "../../../tests/fixtures/situations.ts";

type Hall = ReturnType<typeof openCrew>;

const benchOf = (stationIndex: number, index = 0) => ({ kind: "bench", stationIndex, index });
const spotAt = ({ plan }: Hall, stationIndex: number, index = 0) =>
  plan.stations[stationIndex]?.benches[index]?.gnome;
const isOutside = ({ plan }: Hall, x: number) => x < -plan.hall.width / 2;
const countInside = (hall: Hall) =>
  hall.crew.gnomes().filter(({ position }) => !isOutside(hall, position.x)).length;

/** Кто вошёл в дверь, пока все не разошлись по местам: у каждого новичка куб, который он внёс. */
function watchEntrances(hall: Hall) {
  const known = new Set(hall.crew.gnomes().map(({ id }) => id));
  const entered: (string | undefined)[] = [];
  const look = () => {
    for (const { id, cube, position } of hall.crew.gnomes()) {
      if (known.has(id)) continue;
      known.add(id);
      expect(isOutside(hall, position.x)).toBe(true);
      entered.push(cube);
    }
  };
  hall.crew.advance(1 / 60);
  look();
  hall.waitUntil(() => {
    look();
    return !hall.actions().some((action) => ["walk", "carryCube", "stand"].includes(action));
  });
  return entered;
}

describe("Новая задача", () => {
  // Scenario: scene/task-moves / Гном встаёт с дивана к новой задаче
  test("Гном встаёт с дивана к новой задаче", () => {
    const hall = openCrew(3, { restingWorkers: 1 });
    hall.learn({ tasksAtStations: [atStation("171", 0)] });
    hall.crew.advance(1 / 60);
    expect(hall.actions()).toEqual(["walk"]);
    const cubesOnWay: number[] = [];
    hall.waitUntil(() => {
      const hasCome = hall.gnomeAt(spotAt(hall, 0)) !== undefined;
      if (!hasCome) cubesOnWay.push(hall.crew.cubes().length);
      return hasCome;
    });
    expect(new Set(cubesOnWay)).toEqual(new Set([0]));
    hall.settle();
    expect(hall.cubeOf("171")?.place).toEqual(benchOf(0));
    expect(hall.actions()).toEqual(["workAtBench"]);
  });

  // Scenario: scene/task-moves / К задаче идёт ближайший из отдыхающих
  test("К задаче идёт ближайший из отдыхающих", () => {
    // Первый участок стоит справа от зоны отдыха, поэтому ближе сидящий на втором месте.
    const hall = openCrew(3, { restingWorkers: 2 });
    const [left, right] = hall.plan.restSeats;
    const target = spotAt(hall, 0) ?? { x: 0, z: 0 };
    const away = (seat: typeof left) =>
      Math.hypot((seat?.approach.x ?? 0) - target.x, (seat?.approach.z ?? 0) - target.z);
    const far = away(left) > away(right) ? left : right;
    hall.learn({ tasksAtStations: [atStation("171", 0)], restingWorkers: 1 });
    hall.crew.advance(1 / 60);
    expect(hall.actions().sort()).toEqual(["restSitting", "walk"]);
    expect(hall.gnomeAt(far?.seat)?.action).toBe("restSitting");
  });

  // Scenario: scene/task-moves / Гном встаёт с дивана к новой задаче
  test("Верстаки первого участка заняты: гном садится на пол, и куб появляется там", () => {
    const old = atStation("170", 0);
    const hall = openCrew(2, { tasksAtStations: [old], restingWorkers: 1 }, 1);
    hall.learn({ tasksAtStations: [old, atStation("171", 0)] });
    hall.settle();
    expect(hall.cubeOf("171")?.place).toEqual({ kind: "floor", stationIndex: 0, index: 0 });
    expect(hall.actions().sort()).toEqual(["workAtBench", "workOnFloor"]);
  });

  // Scenario: scene/task-moves / К новой задаче некому встать
  test("К новой задаче некому встать", () => {
    const hall = openCrew(3, {});
    hall.learn({ tasksAtStations: [atStation("171", 0)] });
    expect(watchEntrances(hall)).toEqual([undefined]);
    expect(hall.cubeOf("171")?.place).toEqual(benchOf(0));
    expect(hall.gnomeAt(spotAt(hall, 0))?.action).toBe("workAtBench");
  });

  // Scenario: scene/task-moves / К новой задаче некому встать
  test("Две новые задачи, отдыхает один: второй входит в дверь", () => {
    const hall = openCrew(3, { restingWorkers: 1 });
    hall.learn({ tasksAtStations: [atStation("171", 0), atStation("172", 0)] });
    expect(watchEntrances(hall)).toEqual([undefined]);
    expect(hall.actions()).toEqual(["workAtBench", "workAtBench"]);
  });
});

describe("Задача перешла на другой этап", () => {
  // Scenario: scene/task-moves / Гном несёт куб на следующий участок
  test.each([
    ["Гном несёт куб на следующий участок", 1, 2],
    ["Задача вернулась на предыдущий участок", 1, 0],
  ])("%s", (_case, from, to) => {
    const hall = openCrew(3, { tasksAtStations: [atStation("170", from)] });
    const [{ id } = { id: -1 }] = hall.crew.gnomes();
    hall.learn({ tasksAtStations: [atStation("170", to)] });
    hall.crew.advance(1 / 60);
    expect(hall.gnomeWith("170")).toMatchObject({ id, action: "carryCube" });
    expect(hall.cubeOf("170")?.place).toBeUndefined();
    hall.settle();
    expect(hall.crew.cubes().map(({ place }) => place)).toEqual([benchOf(to)]);
    expect(hall.gnomeAt(spotAt(hall, to))).toMatchObject({ id, action: "workAtBench" });
  });
});

describe("Задача пришла не с первого этапа", () => {
  // Scenario: scene/task-moves / Куб вносят через дверь на третий участок
  test.each([
    ["Куб вносят через дверь на третий участок", 1, ["163"]],
    ["Отдыхающих нет: работать входит второй гном", 0, ["163", undefined]],
  ])("%s", (_case, restingWorkers, expected) => {
    const hall = openCrew(3, { restingWorkers });
    hall.learn({ tasksAtStations: [atStation("163", 2)] });
    expect(watchEntrances(hall)).toEqual(expected);
    expect(hall.cubeOf("163")?.place).toEqual(benchOf(2));
    expect(hall.actions()).toEqual(["workAtBench"]);
  });
});

describe("Фабрика передала задачу человеку", () => {
  // Scenario: scene/task-moves / Гном уносит куб в зону ожидания
  test("Гном уносит куб в зону ожидания", () => {
    const hall = openCrew(3, { tasksAtStations: [atStation("170", 1)] });
    hall.learn({ awaitingTasks: [ownWaiting("170")] });
    hall.crew.advance(1 / 60);
    expect(hall.gnomeWith("170")?.action).toBe("carryCube");
    expect(hall.cubeOf("170")?.sign).toBeUndefined();
    hall.settle();
    expect(hall.cubeOf("170")).toEqual({
      taskNumber: "170",
      place: { kind: "waiting", index: 0 },
      sign: "escalationSign",
    });
    expect(hall.gnomeAt(hall.plan.waitingSpots[0]?.gnome)?.action).toBe("waitAtCube");
  });

  // Scenario: scene/task-moves / Гном уносит куб в зону ожидания
  test("Мест ожидания нет: гном ставит куб в стопку и стоит рядом", () => {
    const waiting = openCrew(1, {}, 1).plan.waitingSpots.map((_, index) =>
      ownWaiting(String(index + 1)),
    );
    const hall = openCrew(1, { tasksAtStations: [atStation("170", 0)], awaitingTasks: waiting }, 1);
    hall.learn({ awaitingTasks: [...waiting, ownWaiting("170")] });
    hall.settle();
    expect(hall.cubeOf("170")?.place).toEqual({ kind: "pile", index: 0 });
    expect(new Set(hall.actions())).toEqual(new Set(["waitAtCube"]));
  });
});

describe("Чужая ждущая задача", () => {
  // Scenario: scene/task-moves / Чужой куб вносят в зону ожидания
  test("Чужой куб вносят в зону ожидания", () => {
    const hall = openCrew(3, { restingWorkers: 1 });
    hall.learn({ restingWorkers: 1, awaitingTasks: [foreignWaiting("141")] });
    expect(watchEntrances(hall)).toEqual(["141"]);
    expect(hall.cubeOf("141")).toMatchObject({ place: { kind: "waiting" }, sign: "infraSign" });
    expect(hall.actions()).toEqual(["restSitting"]);
  });

  // Scenario: scene/task-moves / За чужим кубом идёт отдыхающий гном
  test("За чужим кубом идёт отдыхающий гном", () => {
    const awaitingTasks = [foreignWaiting("141")];
    const hall = openCrew(3, { restingWorkers: 1, awaitingTasks });
    hall.learn({ tasksAtStations: [atStation("141", 0)] });
    hall.crew.advance(1 / 60);
    expect(hall.actions()).toEqual(["walk"]);
    expect(hall.cubeOf("141")?.sign).toBe("infraSign");
    hall.waitUntil(() => hall.gnomeWith("141")?.action === "carryCube");
    expect(hall.cubeOf("141")?.sign).toBeUndefined();
    hall.settle();
    expect(hall.cubeOf("141")?.place).toEqual(benchOf(0));
    expect(hall.actions()).toEqual(["workAtBench"]);
  });

  // Scenario: scene/task-moves / Чужой куб уносят за дверь
  test("Чужой куб уносят за дверь", () => {
    const hall = openCrew(3, { awaitingTasks: [foreignWaiting("141")] });
    hall.learn({});
    hall.waitUntil(() => hall.gnomeWith("141") !== undefined);
    expect(countInside(hall)).toBe(1);
    hall.waitUntil(() => hall.crew.cubes().length === 0);
    hall.crew.advance(1 / 60);
    expect(hall.crew.gnomes()).toEqual([]);
  });

  // Scenario: scene/task-moves / Чужой куб уносят за дверь
  test("Два чужих куба пропали разом: каждый уносит свой гном", () => {
    const hall = openCrew(3, { awaitingTasks: [foreignWaiting("141"), foreignWaiting("142")] });
    hall.learn({});
    expect(watchEntrances(hall)).toEqual([undefined, undefined]);
    expect(hall.crew.cubes()).toEqual([]);
  });
});

describe("Своя ждущая задача", () => {
  // Scenario: scene/task-moves / Свой куб несёт гном, который ждал
  test.each([
    ["Свой куб несёт гном, который ждал", 1],
    ["Задача взята на другом этапе, чем остановилась", 2],
  ])("%s", (_case, stationIndex) => {
    const hall = openCrew(3, { awaitingTasks: [ownWaiting("155")] });
    const [{ id } = { id: -1 }] = hall.crew.gnomes();
    hall.learn({ tasksAtStations: [atStation("155", stationIndex)] });
    hall.crew.advance(1 / 60);
    expect(hall.gnomeWith("155")?.id).toBe(id);
    expect(hall.cubeOf("155")?.sign).toBeUndefined();
    hall.settle();
    expect(hall.cubeOf("155")?.place).toEqual(benchOf(stationIndex));
    expect(hall.actions()).toEqual(["workAtBench"]);
  });

  // Scenario: scene/task-moves / Свою задачу взяла другая фабрика
  test("Свою задачу взяла другая фабрика", () => {
    const hall = openCrew(3, { awaitingTasks: [ownWaiting("155")] });
    const [{ id } = { id: -1 }] = hall.crew.gnomes();
    hall.learn({ restingWorkers: 1 });
    expect(watchEntrances(hall)).toEqual([undefined]);
    expect(hall.crew.cubes()).toEqual([]);
    expect(hall.crew.gnomes()).toMatchObject([{ id, action: "restSitting" }]);
  });
});

describe("Задача ушла из работы", () => {
  // Scenario: scene/task-moves / Гном выносит готовый куб
  test("Гном выносит готовый куб", () => {
    const hall = openCrew(3, { tasksAtStations: [atStation("170", 2)] });
    const [{ id } = { id: -1 }] = hall.crew.gnomes();
    hall.learn({ restingWorkers: 1 });
    hall.crew.advance(1 / 60);
    expect(hall.gnomeWith("170")).toMatchObject({ id, action: "carryCube" });
    expect(watchEntrances(hall)).toEqual([]);
    expect(hall.crew.cubes()).toEqual([]);
    expect(hall.crew.gnomes()).toMatchObject([{ id, action: "restSitting" }]);
  });

  // Scenario: scene/task-moves / Свободному гному негде сесть
  // Scenario: scene/task-moves / Гном несёт куб на следующий участок
  test.each([
    ["Свободному гному негде сесть", {}],
    [
      "Задача перешла на этап, которого нет в конвейере",
      { offPipelineTasks: [{ taskNumber: "170", stage: "lost" }] },
    ],
  ])("%s: куб выносят, и гном не возвращается", (_case, situation) => {
    const hall = openCrew(3, { tasksAtStations: [atStation("170", 2)] });
    hall.learn(situation);
    expect(watchEntrances(hall)).toEqual([]);
    expect(hall.crew.cubes()).toEqual([]);
    expect(hall.crew.gnomes()).toEqual([]);
  });

  // Scenario: scene/task-moves / Гном выносит готовый куб
  test("Задача ушла и сразу снова взята: прежний куб выносят, и вносят новый", () => {
    const hall = openCrew(3, { tasksAtStations: [atStation("170", 2)] });
    hall.learn({});
    hall.crew.advance(0.1);
    hall.learn({ tasksAtStations: [atStation("170", 2)] });
    const cubes = new Set<number>();
    hall.waitUntil(() => {
      cubes.add(hall.crew.cubes().length);
      return hall.crew.cubes().length === 0;
    });
    hall.settle();
    hall.waitUntil(() => hall.actions().join() === "workAtBench");
    expect(cubes).toEqual(new Set([1, 0]));
    expect(hall.cubeOf("170")?.place).toEqual(benchOf(2));
  });
});

describe("Число гномов в зале", () => {
  // Scenario: scene/task-moves / Мест для задач стало больше
  test("Мест для задач стало больше", () => {
    const hall = openCrew(3, { restingWorkers: 1 });
    hall.learn({ restingWorkers: 2 });
    expect(watchEntrances(hall)).toEqual([undefined]);
    expect(hall.actions()).toEqual(["restSitting", "restSitting"]);
    expect(hall.gnomeAt(hall.plan.restSeats[1]?.seat)).toBeDefined();
  });

  // Scenario: scene/task-moves / Мест для задач стало меньше
  test.each([
    ["Мест для задач стало меньше", 2, 1],
    ["Положено 0, отдыхают 3: уходят все", 3, 0],
  ])("%s", (_case, before, after) => {
    const hall = openCrew(3, { restingWorkers: before });
    hall.learn({ restingWorkers: after });
    hall.crew.advance(1 / 60);
    expect(hall.actions().filter((action) => action === "restSitting")).toHaveLength(after);
    expect(watchEntrances(hall)).toEqual([]);
    expect(hall.actions()).toHaveLength(after);
  });
});

/** Случаи, о которых таблица событий молчит. Решения названы в отчёте. */
describe("Событий нет в таблице", () => {
  // Scenario: scene/task-moves / Чужой куб вносят в зону ожидания
  test("Своя ждущая задача, которой в цехе не было: куб вносит гном и остаётся ждать", () => {
    const hall = openCrew(3, {});
    hall.learn({ awaitingTasks: [ownWaiting("155")] });
    expect(watchEntrances(hall)).toEqual(["155"]);
    expect(hall.actions()).toEqual(["waitAtCube"]);
  });

  // Scenario: scene/task-moves / Гном уносит куб в зону ожидания
  test("Задача из работы стала чужой ждущей: куб несёт её гном и уходит", () => {
    const hall = openCrew(3, { tasksAtStations: [atStation("170", 1)] });
    hall.learn({ awaitingTasks: [foreignWaiting("170")] });
    expect(watchEntrances(hall)).toEqual([]);
    expect(hall.cubeOf("170")?.place).toEqual({ kind: "waiting", index: 0 });
    expect(hall.crew.gnomes()).toEqual([]);
  });

  // Scenario: scene/task-moves / Чужой куб вносят в зону ожидания
  test("Чужая ждущая задача стала своей: к кубу подходит гном из-за двери", () => {
    const hall = openCrew(3, { awaitingTasks: [foreignWaiting("141")] });
    hall.learn({ awaitingTasks: [ownWaiting("141", "infra")] });
    expect(watchEntrances(hall)).toEqual([undefined]);
    expect(hall.actions()).toEqual(["waitAtCube"]);
  });

  // Scenario: scene/task-moves / Чужой куб уносят за дверь
  test("Место ожидания освободилось: чужой куб из стопки стоит на нём без носильщика", () => {
    const { waitingSpots } = openCrew(1, {}, 1).plan;
    const all = [...waitingSpots, undefined].map((_, index) => foreignWaiting(String(index + 1)));
    const hall = openCrew(1, { awaitingTasks: all }, 1);
    hall.learn({ awaitingTasks: all.slice(1) });
    expect(watchEntrances(hall)).toEqual([undefined]);
    expect(hall.cubeOf(String(all.length))?.place).toEqual({ kind: "waiting", index: 0 });
  });
});
