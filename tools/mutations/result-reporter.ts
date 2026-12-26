import { describeResult } from "./describe-result.ts";

type Results = { systemUnderTestMetrics: { metrics: Parameters<typeof describeResult>[0] } };

function onMutationTestReportReady(_report: unknown, results: Results) {
  // biome-ignore lint/suspicious/noConsole: это вывод команды.
  console.log(describeResult(results.systemUnderTestMetrics.metrics));
}

/** Stryker находит свои дополнения по этому имени и вызывает отчёт, когда мутации проверены. */
export const strykerPlugins = [
  { kind: "Reporter", name: "result", value: { onMutationTestReportReady } },
];
