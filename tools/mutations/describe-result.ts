type Counts = {
  /** Мутации, на которых удалось запустить тесты. */
  totalValid: number;
  /** Мутации, при которых ни один тест не упал. */
  totalUndetected: number;
};

/** Итог словами. Без него успех не отличить от сбоя: о замеченных мутациях Stryker молчит. */
export function describeResult({ totalValid, totalUndetected }: Counts): string {
  const checked = `Мутаций проверено: ${totalValid}.`;
  if (totalValid === 0) return `${checked} В названных файлах менять нечего.`;
  if (totalUndetected === 0) return `${checked} Все замечены.`;
  return `${checked} Не замечено: ${totalUndetected}, они перечислены выше.`;
}
