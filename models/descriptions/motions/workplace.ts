// Мерки цеха, по которым поставлены движения. Длины даны в единицах сцены, а время в секундах.

/** Во сколько раз гном в сцене меньше, чем в лепке. */
const SCALE = 0.8;

/** Высота верстака, высота куба на полу, сторона куба и расстояние от гнома до его середины. */
const PLACE = { top: 0.86, floor: 0.06, cube: 0.5, reach: 0.84 };

/** Сколько гном ставит куб и в какой момент его отпускает. */
export const SET = { long: 1, free: 0.55 };

/** Из чего состоит прыжок: присел, летит, приземлился. */
export const JUMP = { ready: 0.22, fly: 0.45, land: 0.36 };

// Дальше те же мерки в единицах лепки: X идёт влево от гнома, Y вверх, Z вперёд.

/** Половина стороны куба. */
export const HALF = PLACE.cube / 2 / SCALE;
/** Где у куба, который стоит перед гномом, ближняя грань и середина. */
export const FRONT = (PLACE.reach - PLACE.cube / 2) / SCALE;
export const CUBE_AHEAD = PLACE.reach / SCALE;
/** Высота середины куба на верстаке и на полу. */
export const CUBE_ON_TABLE = (PLACE.top + PLACE.cube / 2) / SCALE;
export const CUBE_ON_FLOOR = (PLACE.floor + PLACE.cube / 2) / SCALE;
/** Насколько ниже таз, когда гном сидит. */
export const SEAT = 0.67;
