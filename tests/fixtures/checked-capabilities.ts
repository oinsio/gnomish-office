import type { CheckedFiles } from "./checked-files.ts";

export type ProjectScenario = { capability: string; scenario: string };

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
  `- ${capability} / ${scenario} => src/example.test.ts\n`;

/** Сколько секунд работает каждый сценарий. Он назван так же, как в списке исключений. */
function createScenarioTimes() {
  const longScenarios = new Map<string, number>();
  let otherSeconds = 0;

  const setSeconds = (scenario: string, duration: number) => longScenarios.set(scenario, duration);

  /** Задаёт время каждому сценарию, о времени которого отдельно не сказано. */
  function setOtherSeconds(duration: number) {
    otherSeconds = duration;
  }

  const secondsOf = (scenario: string) => longScenarios.get(scenario) ?? otherSeconds;

  return { setSeconds, setOtherSeconds, secondsOf };
}

/** Возможности пробного проекта и их сценарии. Спецификации сразу попадают в файлы проекта. */
export function createCheckedCapabilities(files: CheckedFiles) {
  const scenarios = new Map<string, readonly DescribedScenario[]>();
  const failing: string[] = [];
  const times = createScenarioTimes();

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
    failing.push(`${capability} / ${scenario}`);
  }

  /** Все сценарии возможности, которые в ней уже есть, упадут. */
  function failAll(capability: string) {
    for (const { name } of scenarios.get(capability) ?? []) {
      failing.push(`${capability} / ${name}`);
    }
  }

  /** Добавляет возможности сценарий, который работает столько секунд. */
  function addLongScenario(capability: string, scenario: string, duration: number) {
    addScenario(capability, scenario);
    times.setSeconds(`${capability} / ${scenario}`, duration);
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

  const failingScenarios = () => failing;

  const scenarioSeconds = () =>
    allScenarios().map(({ capability, scenario }) => {
      const name = `${capability} / ${scenario}`;
      return [name, times.secondsOf(name)] as const;
    });

  return {
    add,
    addScenario,
    addFailingScenario,
    failAll,
    addLongScenario,
    setOtherSeconds: times.setOtherSeconds,
    addChange,
    addException,
    allScenarios,
    failingScenarios,
    scenarioSeconds,
  };
}

export type CheckedCapabilities = ReturnType<typeof createCheckedCapabilities>;
