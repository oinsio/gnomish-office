import { expect } from "@playwright/test";
import { removeBuiltPart } from "../built-inventory.ts";
import {
  addGnomeModel,
  addSwitchPart,
  addTraitValue,
  changeOutfit,
  nameCarryPart,
  removeHairdos,
} from "../gnome-set-files.ts";
import { Given, type NamedPassport, Then } from "../scenario-test.ts";
import { outputLines } from "./model-sets.ts";

Given(
  "в наборе {value} названа модель гнома {value}, которой нет в описи моделей",
  ({ application }, set: string, model: string) => {
    application.changes.edits.push(addGnomeModel(set, model));
  },
);

Given(
  "в наборе {value} у черты {value} названо значение {value}, которого нет в файле гардероба",
  ({ application }, set: string, trait: string, value: string) => {
    application.changes.edits.push(addTraitValue(set, trait, value));
  },
);

Given(
  "в наборе {value} у черты {value} значение {value} названо дважды",
  ({ application }, set: string, trait: string, value: string) => {
    application.changes.edits.push(addTraitValue(set, trait, value));
  },
);

Given(
  "в наборе {value} у рубашки {value} нет части для фигуры {value}",
  ({ application }, set: string, shirt: string, figure: string) => {
    expect(set).toBe("gnomes");
    application.changes.edits.push(removeBuiltPart("wardrobe", `Shirt-${shirt}-${figure}`));
  },
);

Given(
  "в наборе {value} вещи роли {value} называют фартук {value}, которого нет в наборе",
  ({ application }, set: string, role: string, apron: string) => {
    application.changes.edits.push(changeOutfit({ set, role }, "фартук", [apron]));
  },
);

Given(
  "в наборе {value} вещи роли {value} называют черту {value}, которой нет в наборе",
  ({ application }, set: string, role: string, trait: string) => {
    application.changes.edits.push(changeOutfit({ set, role }, trait, ["off"]));
  },
);

Given(
  "в наборе {value} вещи роли {value} не оставляют ни одной рубашки",
  ({ application }, set: string, role: string) => {
    application.changes.edits.push(changeOutfit({ set, role }, "рубашка", []));
  },
);

Given(
  "в наборе {value} модели {value} не подходит ни одна причёска",
  ({ application }, set: string, model: string) => {
    application.changes.edits.push(removeHairdos(set, model));
  },
);

type StrangePart = { part: string; group: string };
const carryCube = "нести куб";

Given(
  "в паспорте роли {passport} движение действия {value} называет группу {value}, которой нет в паспорте",
  ({ application }, { set, role }: NamedPassport, action: string, group: string) => {
    expect(action).toBe(carryCube);
    application.changes.edits.push(nameCarryPart(set, role, group, "Gnome_Hand-fist-l"));
  },
);

Given(
  "в паспорте роли {passport} движение действия {value} называет часть {strangePart}",
  ({ application }, { set, role }: NamedPassport, action: string, strange: StrangePart) => {
    expect(action).toBe(carryCube);
    application.changes.edits.push(nameCarryPart(set, role, strange.group, strange.part));
  },
);

Given(
  "в паспорте роли {passport} группа {value} называет часть {value}, которой нет ни в одной модели гнома",
  ({ application }, { set, role }: NamedPassport, group: string, part: string) => {
    application.changes.edits.push(addSwitchPart(set, role, [group], part));
  },
);

Given(
  "в паспорте роли {passport} часть {value} названа в группах {values}",
  ({ application }, { set, role }: NamedPassport, part: string, groups: string[]) => {
    application.changes.edits.push(addSwitchPart(set, role, groups, part));
  },
);

const expectNamed = (output: string, words: string[]) =>
  expect(outputLines(output, words)).not.toEqual([]);

Then(
  "проверки называют набор {value} и модель {value}",
  ({ lastCheck }, set: string, model: string) => expectNamed(lastCheck.output, [set, model]),
);

Then(
  "проверки называют набор {value} и черту {value} и значение {value}",
  ({ lastCheck }, set: string, trait: string, value: string) =>
    expectNamed(lastCheck.output, [set, trait, value]),
);

Then(
  "проверки называют набор {value} и черту {value}, значение {value} и модель {value}",
  // biome-ignore lint/complexity/useMaxParams: шаг использует каждое значение фразы
  ({ lastCheck }, set: string, trait: string, value: string, model: string) =>
    expectNamed(lastCheck.output, [set, trait, value, model]),
);

Then(
  "проверки называют набор {value} и роль {value} и значение {value}",
  ({ lastCheck }, set: string, role: string, value: string) =>
    expectNamed(lastCheck.output, [set, role, value]),
);

Then(
  "проверки называют набор {value} и роль {value} и черту {value}",
  ({ lastCheck }, set: string, role: string, trait: string) =>
    expectNamed(lastCheck.output, [set, role, trait]),
);

Then(
  "проверки называют набор {value} и модель {value} и черту {value}",
  ({ lastCheck }, set: string, model: string, trait: string) =>
    expectNamed(lastCheck.output, [set, model, trait]),
);
