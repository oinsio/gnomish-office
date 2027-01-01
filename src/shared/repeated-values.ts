/** Значения, которые встречаются больше одного раза. Каждое названо один раз. */
export const repeatedIn = (values: readonly string[]): string[] => [
  ...new Set(values.filter((value, index) => values.indexOf(value) !== index)),
];
