/** Номер участка с точкой: `2.`. Порядковый номер считается с нуля. */
export const numberStation = (index: number) => `${index + 1}.`;

/** Этап с номером его участка: `2. implement`. Порядковый номер считается с нуля. */
export const labelStation = (stage: string, index: number) => `${numberStation(index)} ${stage}`;
