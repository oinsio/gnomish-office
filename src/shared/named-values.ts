/** Тип значения из списка именованных значений: `ValueOf<typeof Availability>`. */
export type ValueOf<Names> = Names[keyof Names];
