import { expect } from "@playwright/test";
import { changeFile, type LinkedProject, readySpec } from "../linked-project.ts";
import { Given } from "../scenario-test.ts";

const proposal = changeFile("add-bell", "proposal.md");
const bellSpec = changeFile("add-bell", "specs/app/bell/spec.md");
const launchSpec = readySpec("app/launch");
const archived = "openspec/changes/archive/2026/12/2026-12-24-launch-app";

const requirementsHeading = "## Требования\n\n";

function addToProposal(project: LinkedProject, item: string) {
  project.edit(proposal, (text) =>
    text.replace(requirementsHeading, `${requirementsHeading}${item}\n`),
  );
}

/** Новое требование, на которое спецификация уже ссылается. Так в проекте остаётся одно нарушение. */
function addCoveredRequirement(project: LinkedProject, id: string, text: string) {
  addToProposal(project, `- **${id}** ${text}`);
  project.edit(bellSpec, (spec) => spec.replace("**: FR1,", `**: FR1, ${id},`));
}

Given("в изменении {value} есть только предложение", ({ linkedProject }, change: string) => {
  for (const path of linkedProject.files.keys()) {
    if (path !== changeFile(change, "proposal.md")) linkedProject.files.delete(path);
  }
  expect([...linkedProject.files.keys()]).toEqual([changeFile(change, "proposal.md")]);
});

Given("в предложении есть цель {value}", ({ linkedProject }, goal: string) => {
  expect(linkedProject.files.get(proposal)).toContain(`- **${goal}** `);
});

Given(
  "в предложении есть требование {value} с целью {value}",
  ({ linkedProject }, id: string, goal: string) => {
    expect(linkedProject.files.get(proposal)).toContain(`- **${id}** (${goal}) `);
  },
);

Given("в предложении номер {value} стоит у двух требований", ({ linkedProject }, id: string) => {
  addToProposal(linkedProject, `- **${id}** (G1) Звонок слышно в соседней комнате.`);
});

Given("в предложении требование названо {value}", ({ linkedProject }, id: string) => {
  addToProposal(linkedProject, `- **${id}** (G1) Звонок слышно в соседней комнате.`);
});

Given(
  "в предложении цель {value} не названа ни в одном требовании",
  ({ linkedProject }, goal: string) => {
    linkedProject.edit(proposal, (text) =>
      text.replace("## Чего не", `- **${goal}** Человек отдыхает.\n\n## Чего не`),
    );
  },
);

Given("в предложении требование {value} не называет цель", ({ linkedProject }, id: string) => {
  addCoveredRequirement(linkedProject, id, "Звонок слышно в соседней комнате.");
});

Given(
  "в предложении требование {value} называет цель {value}, которой нет",
  ({ linkedProject }, id: string, goal: string) => {
    addCoveredRequirement(linkedProject, id, `(${goal}) Звонок слышно в соседней комнате.`);
  },
);

Given("в предложении внутри блока кода стоит {value}", ({ linkedProject }, line: string) => {
  addToProposal(linkedProject, `\`\`\`markdown\n${line}\n\`\`\`\n`);
});

/** Убирает номер из всех строк об источнике в спецификациях изменения. */
function dropSource(project: LinkedProject, id: string) {
  project.edit(bellSpec, (text) =>
    text
      .replace(`${id}, `, "")
      .replace(`, ${id} of`, " of")
      .replace(`**: ${id} of add-bell`, "**: FR1 of add-bell"),
  );
}

Given(
  "на {value} из предложения не ссылается ни одна спецификация",
  ({ linkedProject }, id: string) => {
    if (linkedProject.files.get(proposal)?.includes(`**${id}**`)) dropSource(linkedProject, id);
    else addToProposal(linkedProject, `- **${id}** (G1) Звонок легко заменить.`);
    expect(linkedProject.files.get(bellSpec)).not.toContain(id);
  },
);

Given(
  "на {value} из {value} не ссылается ни одна спецификация",
  ({ linkedProject }, id: string, file: string) => {
    expect(linkedProject.files.get(changeFile("add-bell", file))).toContain(`| ${id} |`);
    dropSource(linkedProject, id);
  },
);

Given("в требовании {value} написано {text}", ({ linkedProject }, id: string, addition: string) => {
  linkedProject.edit(proposal, (text) =>
    text.replace(new RegExp(`^- \\*\\*${id}\\*\\* .*$`, "m"), (item) => `${item} ${addition}.`),
  );
});

const removedPart = (name: string) => `# Запуск

## REMOVED Requirements

### Requirement: ${name}
**Reason**: Браузер больше не открывается сам.
**Migration**: Убери ключ из команды.
`;

const launchDelta = (change: string) => changeFile(change, "specs/app/launch/spec.md");

Given(
  "изменение {value} удаляет требование {text}",
  ({ linkedProject }, change: string, name: string) => {
    expect(linkedProject.files.get(launchSpec)).toContain(`### Requirement: ${name}\n`);
    linkedProject.files.set(launchDelta(change), removedPart(name));
  },
);

Given("у удаляемого требования нет строки об источнике", ({ linkedProject }) => {
  expect(linkedProject.files.get(launchDelta("add-bell"))).not.toContain("Implements");
});

Given(
  "на {value} из предложения ссылается только удаляемое требование",
  ({ linkedProject }, id: string) => {
    dropSource(linkedProject, id);
    linkedProject.edit(
      launchDelta("add-bell"),
      (text) => `${text}\n**Implements**: ${id} of add-bell\n`,
    );
  },
);

Given("изменение {value} лежит в архиве", ({ linkedProject }, change: string) => {
  expect(archived).toMatch(new RegExp(`-${change}$`));
  expect(linkedProject.files.has(`${archived}/proposal.md`)).toBe(true);
});

Given(
  "в предложении изменения {value} требование {value} не называет цель",
  ({ linkedProject }, change: string, id: string) => {
    expect(archived).toMatch(new RegExp(`-${change}$`));
    linkedProject.edit(`${archived}/proposal.md`, (text) => `${text}- **${id}** Без цели.\n`);
  },
);

Given(
  "требование в {value} ссылается на {value}",
  ({ linkedProject }, folder: string, source: string) => {
    expect(launchSpec).toContain(folder);
    expect(linkedProject.files.get(launchSpec)).toContain(`**Implements**: ${source}\n`);
  },
);

/** Меняет строку об источнике у требования готовой спецификации. */
function editSource(project: LinkedProject, name: string, change: (line: string) => string) {
  const place = new RegExp(`(### Requirement: ${name}\\n.*\\n\\n)(\\*\\*Implements.*\\n)`);
  project.edit(launchSpec, (text) =>
    text.replace(place, (_all, start: string, line: string) => start + change(line)),
  );
}

Given("у требования {text} строка об источнике отсутствует", ({ linkedProject }, name: string) => {
  editSource(linkedProject, name, () => "");
});

Given(
  "у требования {text} строка об источнике повторяется дважды",
  ({ linkedProject }, name: string) => {
    editSource(linkedProject, name, (line) => line + line);
  },
);

Given(
  "у требования {text} строка об источнике равна {value}",
  ({ linkedProject }, name: string, source: string) => {
    editSource(linkedProject, name, () => `**Implements**: ${source}\n`);
  },
);
