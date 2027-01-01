import fc from "fast-check";
import { describe, expect, test } from "vitest";
import type { Appearance, AppearanceChoices, Trait } from "../roles.ts";
import { chooseAppearance, haveSameLook } from "./gnome-appearances.ts";

type Choices = Partial<Omit<AppearanceChoices, "traits">> & {
  values?: Partial<Record<Trait, string[]>>;
};

const glassUnseen = { goggles: ["off"] };

/** Набор, в котором названо только то, что важно тесту. */
const choicesOf = ({ models, values = {}, outfits }: Choices): AppearanceChoices => ({
  models: models ?? [{ name: "boy", suits: {} }],
  traits: (Object.keys(values) as Trait[]).map((trait) => ({
    trait,
    values: values[trait] ?? [],
    unseenWith: trait === "glass" ? glassUnseen : {},
  })),
  outfits: { worker: {}, judge: {}, arbiter: {}, ...outfits },
});

const named = (...names: string[]) => names.map((name) => ({ name, suits: {} }));
const wearing = (values: Appearance["values"], model = "boy"): Appearance => ({ model, values });
const sevenModels = named("boy", "girl", "blonde", "brunette", "elder", "sage", "jolly");

type Role = keyof AppearanceChoices["outfits"];

/** Впускает гномов этих ролей по одному. Каждый следующий видит облики предыдущих. */
function enter(choices: AppearanceChoices, roles: readonly Role[], chance = () => 0) {
  const inHall: Appearance[] = [];
  for (const role of roles) {
    const appearance = chooseAppearance({ choices, role, inHall, chance });
    if (appearance) inHall.push(appearance);
  }
  return inHall;
}

const workers = (count: number): Role[] => Array.from({ length: count }, () => "worker");
const countOf = <Item>(items: readonly Item[], wanted: Item) =>
  items.filter((item) => item === wanted).length;

const newcomer = (choices: AppearanceChoices, inHall: Appearance[], chance = () => 0) =>
  chooseAppearance({ choices, role: "worker", inHall, chance });

/** Случай, который отвечает этими числами по кругу. */
function chanceOf(numbers: number[]) {
  let next = 0;
  return () => numbers[next++ % numbers.length] ?? 0;
}
const anyChance = fc
  .array(fc.double({ min: 0, max: 0.999, noNaN: true }), { minLength: 1, maxLength: 50 })
  .map((numbers) => chanceOf(numbers));
const anyRoles = fc.array(fc.constantFrom<Role>("worker", "judge", "arbiter"), { maxLength: 40 });

describe("Модель нового гнома", () => {
  // Scenario: scene/crew-variety / Семь гномов семи моделей
  test("Семь гномов семи моделей", () => {
    const roles: Role[] = [...workers(4), "judge", "judge", "arbiter"];
    const models = enter(choicesOf({ models: sevenModels }), roles).map(({ model }) => model);
    expect(new Set(models).size).toBe(7);
  });

  // Scenario: scene/crew-variety / Семь гномов семи моделей
  test.each([
    [1, [1, 0, 0, 0, 0, 0, 0]],
    [14, [2, 2, 2, 2, 2, 2, 2]],
  ])("Гномов в зале: %d", (count, expected) => {
    const models = enter(choicesOf({ models: sevenModels }), workers(count)).map(
      ({ model }) => model,
    );
    expect(sevenModels.map(({ name }) => countOf(models, name))).toEqual(expected);
  });

  // Scenario: scene/crew-variety / Восьмой гном повторяет модель
  test("Восьмой гном повторяет модель", () => {
    const models = enter(choicesOf({ models: sevenModels }), workers(8)).map(({ model }) => model);
    expect(countOf(models, models[7] ?? "")).toBe(2);
  });

  // Scenario: scene/crew-variety / Судья занял модель для работника
  test("Судья занял модель для работника", () => {
    const choices = choicesOf({ models: named("boy", "girl") });
    expect(enter(choices, ["judge", "worker"]).map(({ model }) => model)).toEqual(["boy", "girl"]);
  });

  // Scenario: scene/crew-variety / Судья занял модель для работника
  test("В наборе одна модель: она у всех", () => {
    expect(enter(choicesOf({}), workers(3)).map(({ model }) => model)).toEqual([
      "boy",
      "boy",
      "boy",
    ]);
  });

  // Scenario: scene/crew-variety / Гном из двери получает самую редкую модель
  test("Гном из двери получает самую редкую модель", () => {
    const inHall = ["boy", "boy", "girl", "girl", "elder"].map((model) => wearing({}, model));
    const choices = choicesOf({ models: named("boy", "girl", "elder") });
    expect(newcomer(choices, inHall)?.model).toBe("elder");
  });

  // Scenario: scene/crew-variety / Гном из двери получает самую редкую модель
  test("Числа гномов двух моделей отличаются не больше чем на один при любом случае", () => {
    fc.assert(
      fc.property(anyRoles, anyChance, (roles, chance) => {
        const models = enter(choicesOf({ models: sevenModels }), roles, chance);
        const counts = sevenModels.map(
          ({ name }) => models.filter(({ model }) => model === name).length,
        );
        expect(Math.max(...counts) - Math.min(...counts)).toBeLessThanOrEqual(1);
      }),
    );
  });

  test("Моделей гномов в наборе нет: облика тоже нет", () => {
    expect(newcomer(choicesOf({ models: [] }), [])).toBeUndefined();
  });
});

describe("Черты нового гнома", () => {
  const boots = ["brass", "leather", "fur"];

  // Scenario: scene/crew-variety / Новый гном получает свободные ботинки
  test("Новый гном получает свободные ботинки", () => {
    const inHall = [wearing({ boots: "brass" }), wearing({ boots: "fur" })];
    expect(newcomer(choicesOf({ values: { boots } }), inHall)?.values.boots).toBe("leather");
  });

  // Scenario: scene/crew-variety / Новый гном получает свободные ботинки
  test.each([
    [0, "brass"],
    [0.5, "leather"],
    [0.99, "fur"],
  ])("Все ботинки заняты поровну, случай %d", (number, expected) => {
    const choices = choicesOf({ values: { boots, shirt: ["linen", "knit"] } });
    const inHall = boots.map((worn) => wearing({ boots: worn, shirt: "linen" }));
    expect(newcomer(choices, inHall, () => number)?.values).toEqual({
      boots: expected,
      shirt: "knit",
    });
  });

  // Scenario: scene/crew-variety / Роль важнее редкости
  test("Роль важнее редкости", () => {
    const choices = choicesOf({
      values: { shirt: ["linen", "vest", "navy"] },
      outfits: { worker: { shirt: ["linen"] }, judge: {}, arbiter: {} },
    });
    const shirts = enter(choices, workers(4)).map(({ values }) => values.shirt);
    expect(shirts).toEqual(["linen", "linen", "linen", "linen"]);
  });

  // Scenario: scene/crew-variety / Причёска подходит модели
  test.each([
    [["crop", "wave"], "crop"],
    [["wave"], "wave"],
  ])("Причёска подходит модели: ей подходят %s", (suitable, expected) => {
    const choices = choicesOf({
      models: [
        { name: "girl", suits: { hairdo: ["high", "bob"] } },
        { name: "boy", suits: { hairdo: suitable } },
      ],
      values: { hairdo: ["high", "bob", "crop", "wave"] },
    });
    expect(newcomer(choices, [wearing({ hairdo: "high" }, "girl")])).toEqual(
      wearing({ hairdo: expected }),
    );
  });
});

describe("Из одинаково редких значений гном берёт то, которого нет у его модели", () => {
  // Scenario: scene/crew-variety / Гномы с одним лицом различаются
  test.each([
    { trait: "hairdo", worn: "crop", other: "wave" },
    { trait: "hairColor", worn: "#d0321f", other: "#33303a" },
    { trait: "goggles", worn: "head", other: "eyes" },
    { trait: "shirt", worn: "linen", other: "knit" },
    { trait: "gloves", worn: "on", other: "off" },
  ] as const)("Черта $trait при любом случае", ({ trait, worn, other }) => {
    // Третий гном занимает свой цвет волос модели, а ботинки у всех разные: облики не совпадают.
    const choices = choicesOf({
      values: { [trait]: [worn, other], boots: ["brass", "fur", "leather", "felt"] },
    });
    const inHall = [
      wearing({ [trait]: worn, boots: "brass" }),
      wearing({ [trait]: other, boots: "fur" }, "girl"),
      wearing({ boots: "leather" }),
    ];
    const chosen = [0, 0.99].map((number) => newcomer(choices, inHall, () => number));
    const expected = wearing({ [trait]: other, boots: "felt" });
    expect(chosen).toEqual([expected, expected]);
  });

  // Scenario: scene/crew-variety / Редкость в зале важнее различия с гномом той же модели
  test("Редкость в зале важнее различия с гномом той же модели", () => {
    const choices = choicesOf({
      values: { hairdo: ["crop", "wave"], boots: ["brass", "fur", "leather"] },
    });
    const inHall = [
      wearing({ hairdo: "crop", boots: "brass" }),
      wearing({ hairdo: "wave", boots: "fur" }, "girl"),
      wearing({ hairdo: "wave", boots: "fur" }, "girl"),
    ];
    expect(newcomer(choices, inHall)).toEqual(wearing({ hairdo: "crop", boots: "leather" }));
  });
});

describe("Цвет волос нового гнома", () => {
  const red = "#d0321f";
  const black = "#33303a";
  const dyed = (...hairColor: string[]) => choicesOf({ values: { hairColor } });

  // Scenario: scene/crew-variety / Первый гном модели носит свой цвет
  test("Первый гном модели носит свой цвет", () => {
    expect(newcomer(dyed(red, black), [])).toEqual(wearing({}));
  });

  // Scenario: scene/crew-variety / Второй гном той же модели получает краску
  test("Второй гном той же модели получает краску", () => {
    const inHall = [wearing({}), wearing({ hairColor: red })];
    expect(newcomer(dyed(red, black), inHall)).toEqual(wearing({ hairColor: black }));
  });

  // Scenario: scene/crew-variety / Второй гном той же модели получает краску
  test("Свой цвет носит гном другой модели: новый гном носит свой", () => {
    const choices = { ...dyed(red), models: named("boy", "girl") };
    expect(newcomer(choices, [wearing({}, "boy")])).toEqual(wearing({}, "girl"));
  });

  // Scenario: scene/crew-variety / Второй гном той же модели получает краску
  test.each([
    [0, red],
    [0.99, black],
  ])("Краски заняты поровну, случай %d", (number, expected) => {
    expect(newcomer(dyed(red, black), [wearing({})], () => number)).toEqual(
      wearing({ hairColor: expected }),
    );
  });

  // Scenario: scene/crew-variety / Второй гном той же модели получает краску
  test("Случай велик, а одна краска реже других: выбрана она", () => {
    const inHall = [wearing({}), wearing({ hairColor: black })];
    expect(newcomer(dyed(red, black), inHall, () => 0.99)).toEqual(wearing({ hairColor: red }));
  });

  // Scenario: scene/crew-variety / Свой цвет освободился
  test("Свой цвет освободился", () => {
    expect(newcomer(dyed(red), [wearing({ hairColor: red })])).toEqual(wearing({}));
  });

  // Scenario: scene/crew-variety / Свой цвет освободился
  test("Свой цвет освободился: он важнее краски, которой в зале ещё нет", () => {
    expect(newcomer(dyed(red, black), [wearing({ hairColor: red })])).toEqual(wearing({}));
  });

  // Scenario: scene/crew-variety / В наборе нет красок
  test("В наборе нет красок", () => {
    expect(newcomer(choicesOf({}), [wearing({})])).toEqual(wearing({}));
  });
});

describe("Облик не повторяется", () => {
  // Scenario: scene/crew-variety / Совпавший облик заменён свободным
  test("Свободен только свой цвет волос: гном остаётся некрашеным", () => {
    const choices = choicesOf({ values: { hairColor: ["#d0321f"], boots: ["brass", "fur"] } });
    const inHall = [
      wearing({ boots: "brass" }),
      wearing({ hairColor: "#d0321f", boots: "brass" }),
      wearing({ hairColor: "#d0321f", boots: "fur" }),
      wearing({ hairColor: "#d0321f", boots: "fur" }),
    ];
    expect(newcomer(choices, inHall)).toEqual(wearing({ boots: "fur" }));
  });

  // Scenario: scene/crew-variety / Совпавший облик заменён свободным
  test("Совпавший облик заменён свободным", () => {
    // Рубашка в зале встречается только одна, поэтому ботинки случай выбирает из двух равных.
    const choices = choicesOf({ values: { boots: ["brass", "leather", "fur"] } });
    const inHall = [
      wearing({ boots: "brass" }),
      wearing({ boots: "leather" }),
      wearing({ boots: "fur" }, "ghost"),
    ];
    expect(newcomer(choices, inHall)?.values.boots).toBe("fur");
  });

  // Scenario: scene/crew-variety / Совпавший облик заменён свободным
  test("Меняется последняя по порядку черта", () => {
    const choices = choicesOf({
      values: { shirt: ["linen", "knit"], boots: ["brass", "leather"] },
    });
    const inHall = [
      wearing({ shirt: "linen", boots: "brass" }),
      wearing({ shirt: "knit", boots: "leather" }),
    ];
    expect(newcomer(choices, inHall)?.values).toEqual({ shirt: "linen", boots: "leather" });
  });

  // Scenario: scene/crew-variety / Совпавший облик заменён свободным
  test("Свободное значение есть только у первой черты", () => {
    const choices = choicesOf({
      values: { shirt: ["linen", "knit"], boots: ["brass"] },
      outfits: { worker: {}, judge: {}, arbiter: {} },
    });
    const inHall = [
      wearing({ shirt: "linen", boots: "brass" }),
      wearing({ shirt: "knit", boots: "brass" }, "ghost"),
    ];
    expect(newcomer(choices, inHall)?.values).toEqual({ shirt: "knit", boots: "brass" });
  });

  // Scenario: scene/crew-variety / Совпавший облик заменён свободным
  test("Свободен ровно один облик: гном получает его, даже если это другая модель", () => {
    const choices = choicesOf({
      models: named("boy", "girl"),
      values: { boots: ["brass", "leather"] },
    });
    const inHall = [
      wearing({ boots: "brass" }, "boy"),
      wearing({ boots: "leather" }, "boy"),
      wearing({ boots: "brass" }, "girl"),
      wearing({}, "girl"),
    ];
    expect(newcomer(choices, inHall)).toEqual(wearing({ boots: "leather" }, "girl"));
  });

  // Scenario: scene/crew-variety / Облики кончились
  test("Облики кончились", () => {
    const choices = choicesOf({ values: { boots: ["brass", "leather"] } });
    const inHall = [wearing({ boots: "brass" }), wearing({ boots: "leather" })];
    expect(newcomer(choices, inHall)).toEqual(wearing({ boots: "brass" }));
  });

  // Scenario: scene/crew-variety / Облики кончились
  test("В наборе один облик, а гномов трое", () => {
    const only = wearing({ boots: "brass" });
    expect(enter(choicesOf({ values: { boots: ["brass"] } }), workers(3))).toEqual([
      only,
      only,
      only,
    ]);
  });

  // Scenario: scene/crew-variety / Цвет стёкол без очков не считается
  test.each([
    ["off", true],
    ["head", false],
  ])("Цвет стёкол без очков не считается: очки %s", (goggles, isSame) => {
    const choices = choicesOf({ values: { goggles: [goggles], glass: ["blue", "red"] } });
    const [first, second] = enter(choices, workers(2));
    expect(first?.values.glass).not.toBe(second?.values.glass);
    expect(haveSameLook(choices, first as Appearance, second as Appearance)).toBe(isSame);
  });
});
