/** Вектор или точка: влево от персонажа, вверх, вперёд. */
export type Vector = [number, number, number];

/** Сетка: координаты вершин подряд и номера вершин каждого треугольника. */
export type Surface = { points: Float64Array; triangles: Int32Array };

/** Функция формы. Говорит, как далеко точка от поверхности: минус внутри, плюс снаружи. */
export type Shape = (x: number, y: number, z: number) => number;

/** Что известно о точке поверхности, когда её красят. */
export type Spot = {
  x: number;
  y: number;
  z: number;
  /** Насколько точка открыта свету: 0 в глубокой щели, 1 на открытом месте. */
  openness: number;
  /** Выпуклость мелкая и крупная: больше нуля на гребне, меньше нуля в углублении. */
  ridge: number;
  wideRidge: number;
  /** Куда смотрит поверхность. */
  normal: Vector;
};

/** Краска точки. Функция краски меняет её на месте, потому что точек миллионы. */
export type Paint = { r: number; g: number; b: number; rough: number; metal: number };

/** Лоскут поверхности, разложенный на плоскость. */
export type Chart = {
  faces: number[];
  verts: number[];
  uv: [number, number][];
  width: number;
  height: number;
  /** Насколько подробна картинка на этом лоскуте. */
  detail: number;
  /** Место и масштаб на общей картинке. */
  x: number;
  y: number;
  scale: number;
};

/** Кусок, который лепят отдельно и красят на общей картинке. */
export type Piece = {
  name: string;
  node: string;
  shape: Shape;
  /** Та же форма с мелким рельефом. По ней считают краску и свет. */
  relief?: Shape;
  min: Vector;
  max: Vector;
  /** Шаг лепки и число треугольников после прореживания. */
  step?: number;
  triangleCount?: number;
  /** Готовая сетка вместо лепки. */
  mesh?: Surface;
  /** Насколько изогнутым может быть один лоскут картинки. */
  bendLimit?: number;
  /** Насколько подробна картинка: одно число на весь кусок или своё в каждой точке. */
  detail?: number | Shape;
  /** На каком расстоянии искать, куда смотрит поверхность. */
  probe?: number;
  paintSpot: (spot: Spot, paint: Paint) => void;
  /** Двенадцать примет окраса точки. */
  marks?: (x: number, y: number, z: number) => number[];
  mirror?: boolean;
  /** Левая и правая половины становятся разными частями. */
  sided?: boolean;
  soft?: boolean;
  dim?: number;
  /** Не убирать треугольники, которые спрятаны внутри соседних кусков. */
  keep?: boolean;
  /** Кусок лепится сам по себе, и соседи его не затеняют. */
  local?: boolean;
  /** Набор вещей. Вещи из разных наборов вместе не бывают и друг друга не затеняют. */
  set?: string;
  /** Соседи, тень от которых осталась бы пятном. */
  apart?: string[];
  /** Кусок только лепят, а места на картинке у него нет. */
  under?: boolean;
  /** Переносит точку на изогнутую фигуру и обратно, чтобы там её проредить. */
  curvy?: { on: (point: Vector) => Vector; back: (point: Vector) => Vector };
};

/** Общая картинка и куски, которые на ней лежат. */
export type Sheet = {
  /** Сторона картинки в точках: у готовой модели и у черновой. */
  size: number;
  draftSize: number;
  /** `around` даёт тень, но в модель не попадает. */
  pieces: () => { list: Piece[]; around: Piece[] };
};

/** Вылепленный кусок и его место на общей картинке. */
export type ShapedPiece = {
  piece: Piece;
  surface: Surface;
  normals: Float64Array;
  charts: Chart[];
  sheetSize: number;
};

/** Кость и её доля в движении вершины. */
export type BoneShare = [bone: string, share: number];

/** Часть готовой модели: сетка с одним материалом. */
export type Part = {
  name: string;
  material: number;
  points: ArrayLike<number>;
  normals: ArrayLike<number>;
  uv: ArrayLike<number>;
  triangles: ArrayLike<number>;
  /** Кости каждой вершины. */
  bones: BoneShare[][];
  /** Цвет вершин, по четыре числа. */
  colors?: ArrayLike<number>;
  /** Приметы окраса, по двенадцать чисел. */
  marks?: ArrayLike<number>;
  /** Вторая форма, в которую часть плавно переходит: сдвиг вершин и направлений. */
  pointShifts?: ArrayLike<number>;
  normalShifts?: ArrayLike<number>;
};

/** Картинка до сжатия. `quality` говорит, насколько бережно её сжимать, от 0 до 1. */
export type Picture = {
  color: Uint8Array;
  width: number;
  height: number;
  channels: 3 | 4;
  quality: number;
};

/** Раскрашенная общая картинка: цвет, рельеф, свойства поверхности и приметы окраса. */
export type PaintedSheet = {
  color: Picture;
  normal: Picture;
  surface: Picture;
  /** По три приметы на картинку. */
  marks: Uint8Array[];
};

export type Bone = {
  name: string;
  /** Номер кости, на которой держится эта, или -1. */
  parent: number;
  place: number[];
  rotation: number[];
  /** На сколько кость поднята вместе со всем, что на ней держится. Сетка вылеплена без подъёма. */
  lift?: number;
};

export type Track = {
  name: string;
  path: "rotation" | "translation" | "scale";
  times: ArrayLike<number>;
  values: ArrayLike<number>;
  mode: string;
};

export type Motion = { name: string; tracks: Track[] };

/** Материал в виде, который описан в формате glTF. Картинки названы номерами по порядку. */
export type Material = { name: string } & Record<string, unknown>;

/** Взятые со стороны скелет и движения. */
export type Origin = { name: string; license: string };

/**
 * Описание модели. Сборка вызывает его функции по порядку: форма, краска, скелет, движения.
 * Функции ничего не запоминают, поэтому одинаковое описание всегда даёт одинаковую модель.
 */
export type ModelDescription = {
  title: string;
  license: string;
  origin?: Origin;
  sheets: Record<string, Sheet>;
  parts: (shaped: Record<string, ShapedPiece[]>) => Part[];
  /** Картинки в том порядке, в котором их называют материалы. */
  pictures: (painted: Record<string, PaintedSheet>, isDraft: boolean) => Picture[];
  materials: Material[];
  bones: (parts: Part[]) => Bone[];
  motions: (parts: Part[]) => Motion[];
};
