// 게임 상태의 타입과 초기 상태.
// 코어는 화면과 브라우저에 의존하지 않는다 (DP-4).

/** 땅의 칸 하나. col은 화면의 오른쪽 아래 방향, row는 왼쪽 아래 방향으로 늘어난다. */
export interface Tile {
  readonly col: number;
  readonly row: number;
}

/** 땅 위에 놓인 건물. origin은 건물이 차지하는 칸 중 col과 row가 가장 작은 칸이다. */
export interface Building {
  readonly origin: Tile;
  readonly cols: number;
  readonly rows: number;
}

/** 플레이어가 고를 수 있는 대상. 땅의 빈 칸이거나 집이다. */
export type Target =
  | { readonly kind: 'tile'; readonly tile: Tile }
  | { readonly kind: 'house' };

export interface GameState {
  readonly cols: number;
  readonly rows: number;
  readonly house: Building;
  readonly selected: Target | null;
}

export function createInitialState(): GameState {
  return {
    cols: 8,
    rows: 8,
    house: { origin: { col: 2, row: 2 }, cols: 3, rows: 2 },
    selected: null,
  };
}

export function isInside(state: GameState, tile: Tile): boolean {
  return tile.col >= 0 && tile.col < state.cols && tile.row >= 0 && tile.row < state.rows;
}

export function isOnBuilding(building: Building, tile: Tile): boolean {
  return (
    tile.col >= building.origin.col &&
    tile.col < building.origin.col + building.cols &&
    tile.row >= building.origin.row &&
    tile.row < building.origin.row + building.rows
  );
}
