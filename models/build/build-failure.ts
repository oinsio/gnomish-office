/** Шаг сборки, о котором человек узнаёт из сообщения об отказе. */
export const BuildStep = {
  shape: "форма",
  paint: "краска",
  skeleton: "скелет",
  motions: "движения",
  writing: "запись",
} as const;
export type BuildStep = (typeof BuildStep)[keyof typeof BuildStep];

/** Отказ сборки. Текст называет причину и говорит, что сделать. */
export class BuildFailure extends Error {
  override name = "BuildFailure";
}

/** Текст ошибки. Описание может бросить что угодно, а не только `Error`. */
export const reasonOf = (error: unknown): string =>
  error instanceof Error ? error.message : String(error);

/** Выполняет шаг сборки. Ошибку описания дополняет именем модели и шагом. */
export async function runStep<T>(
  model: string,
  step: BuildStep,
  work: () => T | Promise<T>,
): Promise<T> {
  try {
    return await work();
  } catch (error) {
    if (error instanceof BuildFailure) throw error;
    const message = `Модель ${model}, шаг «${step}»: ${reasonOf(error)}. Исправь описание модели`;
    throw new BuildFailure(message, { cause: error });
  }
}
