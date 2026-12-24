const qualityCodes = "PE RE SE FN CO PO SC US AC LO EX MA OB CS CM AV SL CE".split(" ");

/** Словарь из `.claude/rules/requirement-ids.md`. Тест сверяет их друг с другом. */
export const knownPrefixes: ReadonlySet<string> = new Set([
  ..."G NG U FR UX Q BR D M".split(" "),
  ...qualityCodes.map((code) => `NFR-${code}`),
]);

export const goalPrefix = "G";
/** Требование, на которое обязана сослаться спецификация. Например, `FR1`, `NFR-PE1` или `BR2`. */
export const isRequirementId = (id: string) =>
  /^(FR|UX|BR|NFR-[A-Z]+)\d+$/.test(id) && knownPrefixes.has(id.replace(/\d+$/, ""));
export const isQualityId = (id: string) => id.startsWith("NFR-");
/** Правило предметной области с целью не связано, а остальные требования её называют. */
export const needsGoal = (id: string) => isRequirementId(id) && !id.startsWith("BR");
