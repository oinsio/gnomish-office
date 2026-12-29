import { useState } from "react";

// Requirement: ui/task-card / Задача ушла из цеха при открытой карточке
/** Последние известные сведения. Если новых нет, остаются прежние. */
export function useLastKnown<Value>(value: Value | undefined): Value | undefined {
  const [kept, setKept] = useState(value);
  if (value === undefined || JSON.stringify(value) === JSON.stringify(kept)) return kept;
  setKept(value);
  return value;
}
