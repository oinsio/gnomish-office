import type { CheckedFiles } from "./checked-files.ts";

export type ProjectScenario = { capability: string; scenario: string };

const describeScenario = (name: string) =>
  `#### Scenario: ${name}\n- **WHEN** проходит минута\n- **THEN** ничего не меняется\n`;

const describeCapability = (scenarios: readonly string[]) =>
  `# Возможность\n\n### Requirement: Требование\nТекст.\n\n${scenarios.map(describeScenario).join("\n")}`;

/** Возможности пробного проекта и их сценарии. Спецификации сразу попадают в файлы проекта. */
export function createCheckedCapabilities(files: CheckedFiles) {
  const scenarios = new Map<string, readonly string[]>();
  const failing: string[] = [];
  const longScenarios = new Map<string, number>();
  let otherSeconds = 0;

  function describe(capability: string, names: readonly string[]) {
    scenarios.set(capability, names);
    files.put(`openspec/specs/${capability}/spec.md`, describeCapability(names));
  }

  function add(capability: string, count = 2) {
    const names = Array.from({ length: count }, (_, index) => `Пример ${index + 1}`);
    describe(capability, names);
  }

  function addScenario(capability: string, scenario: string) {
    const names = scenarios.get(capability);
    if (!names) throw new Error(`В пробном проекте нет возможности ${capability}`);
    describe(capability, [...names, scenario]);
  }

  /** Добавляет возможности сценарий, который упадёт. */
  function addFailingScenario(capability: string, scenario: string) {
    addScenario(capability, scenario);
    failing.push(`${capability} / ${scenario}`);
  }

  /** Все сценарии возможности, которые в ней уже есть, упадут. */
  function failAll(capability: string) {
    for (const scenario of scenarios.get(capability) ?? []) {
      failing.push(`${capability} / ${scenario}`);
    }
  }

  /** Добавляет возможности сценарий, который работает столько секунд. */
  function addLongScenario(capability: string, scenario: string, duration: number) {
    addScenario(capability, scenario);
    longScenarios.set(`${capability} / ${scenario}`, duration);
  }

  /** Сколько секунд работает каждый сценарий, о времени которого отдельно не сказано. */
  function setOtherSeconds(duration: number) {
    otherSeconds = duration;
  }

  /** Изменение описывает возможность одним новым сценарием, который ждёт своей задачи. */
  function addChange(change: string, capability: string) {
    const folder = `openspec/changes/${change}`;
    files.put(`${folder}/specs/${capability}/spec.md`, describeCapability(["Новый пример"]));
    files.put(`${folder}/tasks.md`, "- [ ] 1.1 Сделать. Сценарии: «Новый пример»\n");
  }

  /** Все сценарии возможностей из готовых спецификаций. */
  function allScenarios(): ProjectScenario[] {
    return [...scenarios].flatMap(([capability, names]) =>
      names.map((scenario) => ({ capability, scenario })),
    );
  }

  const failingScenarios = () => failing;

  /** Сколько секунд работает каждый сценарий. Он назван так же, как в списке исключений. */
  const scenarioSeconds = () =>
    allScenarios().map(({ capability, scenario }) => {
      const name = `${capability} / ${scenario}`;
      return [name, longScenarios.get(name) ?? otherSeconds] as const;
    });

  return {
    add,
    addFailingScenario,
    failAll,
    addLongScenario,
    setOtherSeconds,
    addChange,
    allScenarios,
    failingScenarios,
    scenarioSeconds,
  };
}

export type CheckedCapabilities = ReturnType<typeof createCheckedCapabilities>;
