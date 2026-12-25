type Counts = {
  /** Порчи, на которых удалось запустить тесты. */
  totalValid: number;
  /** Порчи, при которых ни один тест не упал. */
  totalUndetected: number;
};

/** Итог словами. Без него успех не отличить от сбоя: о замеченных порчах Stryker молчит. */
export function describeResult({ totalValid, totalUndetected }: Counts): string {
  const checked = `Порч проверено: ${totalValid}.`;
  if (totalValid === 0) return `${checked} В названных файлах портить нечего.`;
  if (totalUndetected === 0) return `${checked} Все замечены.`;
  return `${checked} Не замечено: ${totalUndetected}, они перечислены выше.`;
}
