import { changeBuiltLicense } from "../built-inventory.ts";
import { changeCoats, changePassport } from "../model-set-files.ts";
import { Given, type NamedPassport } from "../scenario-test.ts";

Given(
  "паспорт роли {passport} называет готовую модель {value}, которой нет в описи моделей",
  ({ application }, { set, role }: NamedPassport, built: string) => {
    application.changes.edits.push(changePassport(set, role, { built }));
  },
);

Given(
  "паспорт роли {passport} называет и файл в папке набора, и готовую модель {value}",
  ({ application }, { set, role }: NamedPassport, built: string) => {
    application.changes.edits.push(changePassport(set, role, { built, file: "floor.glb" }));
  },
);

Given(
  "паспорт роли {passport} называет готовую модель {value} и лицензию {value}",
  ({ application }, { set, role }: NamedPassport, built: string, license: string) => {
    application.changes.edits.push(changePassport(set, role, { built, license }));
  },
);

Given(
  "в описи моделей у готовой модели {value} названа лицензия {value}",
  ({ application }, model: string, license: string) => {
    application.changes.edits.push(changeBuiltLicense(model, license));
  },
);

Given(
  "в наборе {value} у окраса {value} названы и файл, и краска",
  ({ application }, set: string, code: string) => {
    application.changes.edits.push(
      changeCoats(set, (coats) =>
        coats.map((coat) => (coat.code === code ? { ...coat, paint: { fur: "#d0843c" } } : coat)),
      ),
    );
  },
);

Given(
  "в наборе {value} у окраса {value} нет ни файла, ни краски",
  ({ application }, set: string, code: string) => {
    application.changes.edits.push(
      changeCoats(set, (coats) => coats.map((coat) => (coat.code === code ? { code } : coat))),
    );
  },
);

Given(
  "в наборе {value} краска окраса {value} называет цвет глаз {value}, которого нет в модели котёнка",
  ({ application }, set: string, code: string, eyes: string) => {
    application.changes.edits.push(
      changeCoats(set, (coats) =>
        coats.map((coat) =>
          coat.code === code ? { ...coat, paint: { ...coat.paint, eyes } } : coat,
        ),
      ),
    );
  },
);
