import fc from "fast-check";
import { describe, expect, test } from "vitest";
import { type HiddenFactories, hide, reveal, withoutHidden } from "./hidden-list.ts";

const home = "/Users/anna/.gnomish";
const otherHome = "/Volumes/work/gnomish";

const factory = (project: string, instanceName = "default", place = home) => ({
  home: place,
  project,
  instanceName,
});
const project = (name: string, place = home) => ({ home: place, project: name });
const hiddenFactory = (name: string, instanceName = "default", place = home) => ({
  kind: "factory" as const,
  ...factory(name, instanceName, place),
});
const hiddenProject = (name: string, place = home) => ({
  kind: "project" as const,
  ...project(name, place),
});

const bakery = factory("bakery");
const oldShop = factory("old-shop");

describe("Что входит в найденные", () => {
  const found = { factories: [bakery, oldShop], neverStartedProjects: [] };

  // Scenario: observation/hidden-factories / Человек скрывает фабрику
  // Scenario: observation/factory-discovery / Скрытая фабрика не найдена
  test.each<[string, HiddenFactories, (typeof bakery)[]]>([
    ["ничего не скрыто", [], [bakery, oldShop]],
    ["скрыта фабрика", [hiddenFactory("old-shop")], [bakery]],
    ["скрыт её проект", [hiddenProject("old-shop")], [bakery]],
    [
      "скрыты фабрика и её проект",
      [hiddenFactory("old-shop"), hiddenProject("old-shop")],
      [bakery],
    ],
    ["скрыты все фабрики", [hiddenFactory("old-shop"), hiddenFactory("bakery")], []],
    ["скрыта фабрика, которой нет на диске", [hiddenFactory("ghost")], [bakery, oldShop]],
  ])("%s", (_case, hidden, expected) => {
    expect(withoutHidden(found, hidden).factories).toEqual(expected);
  });

  // Scenario: observation/hidden-factories / Скрыта одна из двух фабрик проекта
  test("Скрыта фабрика default, а second остаётся", () => {
    const both = { factories: [bakery, factory("bakery", "second")], neverStartedProjects: [] };
    expect(withoutHidden(both, [hiddenFactory("bakery")]).factories).toEqual([
      factory("bakery", "second"),
    ]);
  });

  // Scenario: observation/hidden-factories / Фабрику скрытого проекта запустили
  test("У скрытого проекта запустили две фабрики", () => {
    const both = { factories: [bakery, factory("bakery", "second")], neverStartedProjects: [] };
    expect(withoutHidden(both, [hiddenProject("bakery")]).factories).toEqual([]);
  });

  // Scenario: observation/factory-discovery / Скрыта фабрика только в одной папке фабрик
  test("Скрыт проект в одной папке фабрик, а в другой у него есть фабрика", () => {
    const elsewhere = factory("bakery", "default", otherHome);
    const homes = { factories: [bakery, elsewhere], neverStartedProjects: [] };
    expect(withoutHidden(homes, [hiddenProject("bakery")]).factories).toEqual([elsewhere]);
  });

  // Scenario: observation/hidden-factories / Человек скрывает незапускавшийся проект
  // Scenario: observation/factory-discovery / Скрытый проект не назван незапускавшимся
  test("Скрыт один из трёх незапускавшихся проектов", () => {
    const projects = [project("new-shop"), project("new-shop", otherHome), project("library")];
    const visible = withoutHidden({ factories: [], neverStartedProjects: projects }, [
      hiddenProject("new-shop"),
    ]);
    expect(visible.neverStartedProjects).toEqual([
      project("new-shop", otherHome),
      project("library"),
    ]);
  });

  test("Скрыта фабрика, а её проект снова не запускали: проект назван незапускавшимся", () => {
    const found = { factories: [], neverStartedProjects: [project("old-shop")] };
    const hidden = [hiddenFactory("old-shop"), hiddenProject("library")];
    expect(withoutHidden(found, hidden).neverStartedProjects).toEqual([project("old-shop")]);
  });
});

describe("Что можно сделать со скрытым", () => {
  const found = { factories: [bakery], neverStartedProjects: [project("new-shop")] };

  // Scenario: observation/hidden-factories / Человек возвращает фабрику
  test.each([
    ["фабрика найдена", [], hiddenFactory("bakery"), [hiddenFactory("bakery")]],
    [
      "фабрика скрыта",
      [hiddenFactory("old-shop")],
      hiddenFactory("old-shop"),
      [hiddenFactory("old-shop")],
    ],
    ["проект незапускавшийся", [], hiddenProject("new-shop"), [hiddenProject("new-shop")]],
    [
      "проект скрыт",
      [hiddenProject("library")],
      hiddenProject("library"),
      [hiddenProject("library")],
    ],
    ["у проекта есть фабрика", [], hiddenProject("bakery"), "hasFactory"],
    ["фабрики нет", [], hiddenFactory("ghost"), "notFound"],
    ["проекта нет", [], hiddenProject("ghost"), "notFound"],
    ["фабрика есть в другой папке", [], hiddenFactory("bakery", "default", otherHome), "notFound"],
  ] as const)("Скрывают, когда %s", (_case, hidden, record, expected) => {
    expect(hide(hidden, record, found)).toEqual(expected);
  });

  // Scenario: observation/hidden-factories / Фабрика скрыта отдельно от проекта
  test.each([
    ["фабрика найдена", [], hiddenFactory("bakery"), []],
    ["фабрика скрыта", [hiddenFactory("old-shop")], hiddenFactory("old-shop"), []],
    ["проект скрыт", [hiddenProject("library")], hiddenProject("library"), []],
    [
      "проект скрыт, а его фабрика скрыта отдельно",
      [hiddenProject("bakery"), hiddenFactory("bakery", "second")],
      hiddenProject("bakery"),
      [hiddenFactory("bakery", "second")],
    ],
  ])("Возвращают, когда %s", (_case, hidden, record, expected) => {
    expect(reveal(hidden, record)).toEqual(expected);
  });

  test("Возврат одной фабрики проекта оставляет вторую скрытой", () => {
    const hidden = [hiddenFactory("bakery"), hiddenFactory("bakery", "second")];
    expect(reveal(hidden, hiddenFactory("bakery"))).toEqual([hiddenFactory("bakery", "second")]);
  });

  test("Возврат одной записи оставляет остальные того же вида", () => {
    const hidden = [hiddenFactory("old-shop"), hiddenFactory("bakery"), hiddenProject("library")];
    expect(reveal(hidden, hiddenFactory("bakery"))).toEqual([
      hiddenFactory("old-shop"),
      hiddenProject("library"),
    ]);
  });

  test.each([
    ["проект с фабрикой", hiddenProject("bakery"), "hasFactory"],
    ["незапускавшийся проект", hiddenProject("library"), [hiddenProject("library")]],
  ])("Среди нескольких найденных скрывают %s", (_case, record, expected) => {
    const several = {
      factories: [bakery, oldShop],
      neverStartedProjects: [project("new-shop"), project("library")],
    };
    expect(hide([], record, several)).toEqual(expected);
  });

  test("После возврата проекта и фабрики найдены обе фабрики", () => {
    const both = { factories: [bakery, factory("bakery", "second")], neverStartedProjects: [] };
    const hidden = [hiddenProject("bakery"), hiddenFactory("bakery", "second")];
    const returned = reveal(
      reveal(hidden, hiddenProject("bakery")),
      hiddenFactory("bakery", "second"),
    );
    expect(withoutHidden(both, returned).factories).toEqual(both.factories);
  });

  test("Скрыть и вернуть любую найденную фабрику ничего не меняет", () => {
    const names = fc.uniqueArray(fc.string({ minLength: 1 }), { minLength: 1 });
    fc.assert(
      fc.property(names, fc.nat(), (projects, seed) => {
        const all = {
          factories: projects.map((name) => factory(name)),
          neverStartedProjects: [],
        };
        const record = hiddenFactory(projects[seed % projects.length] ?? "");
        expect(withoutHidden(all, reveal([record], record))).toEqual(all);
        expect(hide([], record, all)).toEqual([record]);
      }),
    );
  });
});
