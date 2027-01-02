import type { CheckedFiles } from "./checked-files.ts";

export type ProjectScenario = { capability: string; scenario: string };

/** Так сценарий назван в списке исключений, в отчётах и в сообщениях программы. */
export const fullNameOf = ({ capability, scenario }: ProjectScenario) =>
  `${capability} / ${scenario}`;

/** Сценарий пробного проекта. Если названа фраза, он с неё начинается. */
type DescribedScenario = { name: string; phrase?: string | undefined };

function describeScenario({ name, phrase }: DescribedScenario) {
  const beginning = phrase ? `- **GIVEN** ${phrase}\n` : "";
  return `#### Scenario: ${name}\n${beginning}- **WHEN** проходит минута\n- **THEN** ничего не меняется\n`;
}

const describeCapability = (scenarios: readonly DescribedScenario[]) =>
  `# Возможность\n\n### Requirement: Требование\nТекст.\n\n${scenarios.map(describeScenario).join("\n")}`;

export const specPath = (capability: string) => `openspec/specs/${capability}/spec.md`;

/** Изменение описывает возможность одним новым сценарием, который ждёт своей задачи. */
export const describeChange = (change: string, capability: string) => [
  {
    path: `openspec/changes/${change}/specs/${capability}/spec.md`,
    text: describeCapability([{ name: "Новый пример" }]),
  },
  {
    path: `openspec/changes/${change}/tasks.md`,
    text: "- [ ] 1.1 Сделать. Сценарии: «Новый пример»\n",
  },
];

export const exceptionsFile = "openspec/test-exceptions.md";
/** Строка списка исключений. */
export const describeException = (capability: string, scenario: string) =>
  `- ${fullNameOf({ capability, scenario })} => src/example.test.ts\n`;

/** Чем кончатся сценарии в браузере: какие упадут и сколько секунд проработает каждый. */
function createScenarioOutcomes() {
  const failing = new Set<string>();
  const longScenarios = new Map<string, number>();
  let otherSeconds = 0;

  const fail = (scenario: ProjectScenario) => failing.add(fullNameOf(scenario));
  /** Агент исправил код, и больше ни один сценарий не падает. */
  const repairAll = () => failing.clear();
  const failingScenarios = () => [...failing];

  const setSeconds = (scenario: ProjectScenario, duration: number) =>
    longScenarios.set(fullNameOf(scenario), duration);

  /** Задаёт время каждому сценарию, о времени которого отдельно не сказано. */
  function setOtherSeconds(duration: number) {
    otherSeconds = duration;
  }

  const secondsOf = (scenario: ProjectScenario) =>
    longScenarios.get(fullNameOf(scenario)) ?? otherSeconds;

  return { fail, repairAll, failingScenarios, setSeconds, setOtherSeconds, secondsOf };
}

/** Возможности пробного проекта и их сценарии. Спецификации сразу попадают в файлы проекта. */
export function createCheckedCapabilities(files: CheckedFiles) {
  const scenarios = new Map<string, readonly DescribedScenario[]>();
  const outcomes = createScenarioOutcomes();

  function describe(capability: string, described: readonly DescribedScenario[]) {
    scenarios.set(capability, described);
    files.put(specPath(capability), describeCapability(described));
  }

  function add(capability: string, count = 2) {
    describe(
      capability,
      Array.from({ length: count }, (_, index) => ({ name: `Пример ${index + 1}` })),
    );
  }

  function addScenario(capability: string, name: string, phrase?: string) {
    const described = scenarios.get(capability);
    if (!described) throw new Error(`В пробном проекте нет возможности ${capability}`);
    describe(capability, [...described, { name, phrase }]);
  }

  /** Добавляет возможности сценарий, который упадёт. */
  function addFailingScenario(capability: string, scenario: string) {
    addScenario(capability, scenario);
    outcomes.fail({ capability, scenario });
  }

  /** Все сценарии возможности, которые в ней уже есть, упадут. */
  function failAll(capability: string) {
    for (const { name } of scenarios.get(capability) ?? []) {
      outcomes.fail({ capability, scenario: name });
    }
  }

  /** Добавляет возможности сценарий, который работает столько секунд. */
  function addLongScenario(capability: string, scenario: string, duration: number) {
    addScenario(capability, scenario);
    outcomes.setSeconds({ capability, scenario }, duration);
  }

  function addChange(change: string, capability: string) {
    for (const { path, text } of describeChange(change, capability)) files.put(path, text);
  }

  /** Записывает сценарий в исключения. Раньше этого списка в проекте могло не быть. */
  function addException(capability: string, scenario: string) {
    const exceptions = files.textOf(exceptionsFile) ?? "";
    files.put(exceptionsFile, exceptions + describeException(capability, scenario));
  }

  /** Все сценарии возможностей из готовых спецификаций. */
  function allScenarios(): ProjectScenario[] {
    return [...scenarios].flatMap(([capability, described]) =>
      described.map(({ name }) => ({ capability, scenario: name })),
    );
  }

  const scenarioSeconds = () =>
    allScenarios().map((each) => [fullNameOf(each), outcomes.secondsOf(each)] as const);

  return {
    add,
    addScenario,
    addFailingScenario,
    failAll,
    repairAll: outcomes.repairAll,
    addLongScenario,
    setOtherSeconds: outcomes.setOtherSeconds,
    addChange,
    addException,
    allScenarios,
    failingScenarios: outcomes.failingScenarios,
    scenarioSeconds,
  };
}

export type CheckedCapabilities = ReturnType<typeof createCheckedCapabilities>;
