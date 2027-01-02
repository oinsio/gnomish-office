import { cpSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const setsFolder = "src/scene/model-sets";

/** Описание набора в копии исходного кода. */
export const setFileOf = (root: string, set: string) => join(root, setsFolder, set, "set.json");

/** Движение из файла модели и часть, которую видно только во время него. */
type Motion = { motion: string; part?: string };
type Coat = { code: string; file?: string; license?: string; paint?: Record<string, unknown> };
type Passport = {
  coats?: Coat[];
  file?: string;
  built?: string;
  license?: string;
  motions?: Record<string, Motion[]>;
};
type Passports = Record<string, Passport>;
type SetFile = { props: Passports; actors: Passports };
type SetTexts = {
  name: string;
  coats: Record<string, string>;
  phrases: Record<string, Record<string, string>>;
};

/** Правка копии исходного кода. Получает папку, в которой лежит копия. */
export type SourceEdit = (root: string) => void;

const readJson = (path: string) => JSON.parse(readFileSync(path, "utf8"));

export function changeJson<Content>(path: string, change: (content: Content) => void) {
  const content = readJson(path);
  change(content);
  writeFileSync(path, JSON.stringify(content));
}

/** Слова сценария о ролях и их имена в паспортах. */
const roles: Record<string, [group: keyof SetFile, role: string]> = {
  диван: ["props", "sofa"],
  лежанка: ["props", "catBed"],
  вывеска: ["props", "statusSign"],
  верстак: ["props", "workbench"],
  котёнок: ["actors", "kitten"],
  арбитр: ["actors", "arbiter"],
  судья: ["actors", "judge"],
  работник: ["actors", "worker"],
  куб: ["props", "taskCube"],
  "знак вопроса": ["props", "escalationSign"],
  "знак сбоя": ["props", "infraSign"],
  "знак контрольной точки": ["props", "checkpointSign"],
};

export function changePassports(
  set: string,
  roleName: string,
  change: (group: Passports, role: string) => void,
): SourceEdit {
  const [group, role] = roles[roleName] ?? [];
  if (!group || !role) throw new Error(`Сценарий назвал незнакомую роль «${roleName}»`);
  return (root) =>
    changeJson<SetFile>(setFileOf(root, set), (content) => {
      if (!content[group][role]) throw new Error(`В наборе ${set} и так нет роли ${role}`);
      change(content[group], role);
    });
}

export const removePassport = (set: string, role: string) =>
  changePassports(set, role, (group, name) => {
    delete group[name];
  });

export const changePassport = (
  set: string,
  role: string,
  changed: { file?: string; built?: string; license?: string | undefined },
) =>
  changePassports(set, role, (group, name) => {
    Object.assign(group[name] ?? {}, changed);
  });

/** Слова сценария о действиях персонажа и их имена в паспортах. */
const actions: Record<string, string> = {
  идти: "walk",
  "работать у верстака": "workAtBench",
  проверять: "check",
  одобрять: "approve",
  отказывать: "refuse",
  спать: "sleep",
  прыгать: "jump",
};

/** Называет в паспорте персонажа движение для действия. */
export const nameMotion = (
  { set, role }: { set: string; role: string },
  action: string,
  motion: Motion,
) =>
  changePassports(set, role, (group, name) => {
    const passport = group[name];
    if (passport) passport.motions = { ...passport.motions, [actions[action] ?? action]: [motion] };
  });

/** Первое движение из файла модели персонажа. */
export function motionInFile({ set, role: roleName }: { set: string; role: string }): string {
  const [group, role] = roles[roleName] ?? [];
  const folder = join(setsFolder, set);
  const passport = group && role && (readJson(join(folder, "set.json")) as SetFile)[group][role];
  if (!passport) throw new Error(`В наборе ${set} нет роли «${roleName}»`);
  const file = passport.coats?.[0]?.file ?? passport.file;
  const model = readFileSync(
    file ? join(folder, "models", file) : join("models/built", `${passport.built}.glb`),
  );
  // Описание модели записано в JSON после заголовка в 20 байт.
  const { animations } = JSON.parse(model.toString("utf8", 20, 20 + model.readUInt32LE(12)));
  return animations[0].name;
}

/** Меняет окрасы котёнка в паспорте набора. */
export const changeCoats = (set: string, change: (coats: Coat[]) => Coat[]) =>
  changePassports(set, "котёнок", (group, name) => {
    const passport = group[name];
    if (!passport?.coats) throw new Error(`В наборе ${set} у котёнка нет окрасов`);
    passport.coats = change(passport.coats);
  });

/** Меняет английские названия окрасов набора. */
export const changeCoatNames =
  (set: string, change: (names: Record<string, string>) => void): SourceEdit =>
  (root) =>
    changeJson<SetTexts>(join(root, setsFolder, set, "locales/en.json"), ({ coats }) => {
      change(coats);
    });

/** Меняет фразы набора для одного состояния. Ключами служат номера фраз. */
export const changePhrases =
  (
    { set, language, state }: { set: string; language: string; state: string },
    change: (phrases: Record<string, string>) => void,
  ): SourceEdit =>
  (root) =>
    changeJson<SetTexts>(join(root, setsFolder, set, "locales", `${language}.json`), (texts) => {
      const phrases = texts.phrases[state];
      if (!phrases) throw new Error(`В наборе ${set} нет фраз для состояния ${state}`);
      change(phrases);
    });

/** Новый полный набор: копия простых фигур с другим кодом и названием. */
export const addSet =
  (code: string, name: string): SourceEdit =>
  (root) => {
    const folder = join(root, setsFolder, code);
    cpSync(join(root, setsFolder, "blocks"), folder, { recursive: true });
    changeJson<{ code: string }>(join(folder, "set.json"), (content) => {
      content.code = code;
    });
    for (const language of ["en", "ru"]) {
      changeJson<SetTexts>(join(folder, "locales", `${language}.json`), (texts) => {
        texts.name = name;
      });
    }
  };

/** Убирает фразы набора на этом языке, если они есть. */
export const removeSetTexts =
  (set: string, language: string): SourceEdit =>
  (root) =>
    rmSync(join(root, setsFolder, set, "locales", `${language}.json`), { force: true });

/** Английские фразы набора для состояния по порядку. */
export const phrasesOf = (set: string, state: string): string[] =>
  Object.values(
    (readJson(join(setsFolder, set, "locales/en.json")) as SetTexts).phrases[state] ?? {},
  );

/** Содержимое файлов моделей набора. По нему видно, из какого набора пришла модель. */
export const modelContents = (set: string): Buffer[] => {
  const folder = join(setsFolder, set, "models");
  return readdirSync(folder).map((name) => readFileSync(join(folder, name)));
};
