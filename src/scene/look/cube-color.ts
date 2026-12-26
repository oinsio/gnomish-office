/** Цвета кубов. Они не зависят от набора моделей. */
const cubeColors = ["#ff7a2f", "#4fb3bf", "#f2c14e", "#d95d8b", "#8fc065", "#9d8df1"] as const;

// Requirement: scene/task-cubes / Цвет куба
/** Цвет куба по остатку от деления номера задачи на число цветов. Номер не из цифр даёт первый цвет. */
export const cubeColorOf = (taskNumber: string): string =>
  cubeColors[Number(taskNumber) % cubeColors.length] ?? cubeColors[0];
