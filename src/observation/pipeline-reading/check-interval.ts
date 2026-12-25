const shortestSeconds = 10;
const longestSeconds = 3600;

/** Промежуток сверки, пока человек не задал свой. */
export const usualCheckInterval = 60;

// Requirement: observation/pipeline-reading / Промежуток сверки конвейера
/** Годится ли это значение промежутком сверки. Просьба приходит снаружи, поэтому в ней бывает что угодно. */
export const isCheckInterval = (seconds: unknown): seconds is number =>
  typeof seconds === "number" &&
  Number.isInteger(seconds) &&
  seconds >= shortestSeconds &&
  seconds <= longestSeconds;
