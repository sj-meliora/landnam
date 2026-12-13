// 농장의 배치. 땅의 어느 칸에 무엇이 놓여 있는지를 정한다.
// 칸의 위치만 다루고, 그 칸이 화면의 어디인지는 껍데기가 정한다 (DP-4).

/** 땅의 칸 하나. col은 화면의 오른쪽 아래 방향, row는 왼쪽 아래 방향으로 늘어난다. */
export interface Tile {
  readonly col: number;
  readonly row: number;
}

/** 땅 위에 놓인 것이 차지하는 자리. origin은 그 자리에서 col과 row가 가장 작은 칸이다. */
export interface Plot {
  readonly origin: Tile;
  readonly cols: number;
  readonly rows: number;
}

/** 농장에서 누를 수 있는 곳. */
export type Place = 'house' | 'field' | 'rack' | 'pigsty' | 'yard';

export interface Layout {
  readonly cols: number;
  readonly rows: number;
  /** 이 col부터 바다다. */
  readonly seaFromCol: number;
  readonly places: Readonly<Record<Place, Plot>>;
}

export const LAYOUT: Layout = {
  cols: 10,
  rows: 8,
  seaFromCol: 8,
  places: {
    house: { origin: { col: 1, row: 1 }, cols: 3, rows: 2 },
    pigsty: { origin: { col: 5, row: 0 }, cols: 2, rows: 2 },
    /** 연습용 말뚝이 선 마당. */
    yard: { origin: { col: 4, row: 3 }, cols: 2, rows: 2 },
    field: { origin: { col: 0, row: 4 }, cols: 4, rows: 4 },
    /** 생선을 말리는 덕장. 바닷가에 있다. */
    rack: { origin: { col: 6, row: 5 }, cols: 2, rows: 2 },
  },
};

export function isOnPlot(plot: Plot, tile: Tile): boolean {
  return (
    tile.col >= plot.origin.col &&
    tile.col < plot.origin.col + plot.cols &&
    tile.row >= plot.origin.row &&
    tile.row < plot.origin.row + plot.rows
  );
}

/** 그 칸에 놓인 곳을 돌려준다. 아무것도 없으면 null이다. */
export function placeAt(layout: Layout, tile: Tile): Place | null {
  for (const place of Object.keys(layout.places) as Place[]) {
    if (isOnPlot(layout.places[place], tile)) return place;
  }
  return null;
}
