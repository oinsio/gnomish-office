import { useState } from "react";

/** Прежнее значение, пока новое ему равно. Сведения приходят часто, но меняются редко. */
export function useSteady<Value>(value: Value): Value {
  const [kept, setKept] = useState(value);
  if (kept === value || JSON.stringify(kept) === JSON.stringify(value)) return kept;
  setKept(value);
  return value;
}
