// 쿼터뷰 좌표 변환. 땅의 칸과 화면의 점을 서로 바꾼다.
// 코어는 칸만 알고, 그 칸이 화면의 어디인지는 껍데기만 안다.

import type { Tile } from '../core/layout';

export interface Point {
  readonly x: number;
  readonly y: number;
}

/** 땅을 화면에 놓는 방식. origin은 (0, 0) 칸의 위쪽 꼭짓점이 놓이는 화면의 점이다. */
export interface View {
  readonly originX: number;
  readonly originY: number;
  readonly tileW: number;
  readonly tileH: number;
}

/** 땅 위의 위치를 화면의 점으로 바꾼다. 정수 좌표는 칸의 위쪽 꼭짓점이며, 소수 좌표도 받는다. */
export function gridToScreen(view: View, col: number, row: number): Point {
  return {
    x: view.originX + ((col - row) * view.tileW) / 2,
    y: view.originY + ((col + row) * view.tileH) / 2,
  };
}

/** 화면의 점이 속한 칸을 돌려준다. 땅 바깥의 점이면 땅 바깥의 칸이 나온다. */
export function screenToTile(view: View, x: number, y: number): Tile {
  const a = (x - view.originX) / (view.tileW / 2);
  const b = (y - view.originY) / (view.tileH / 2);
  return { col: Math.floor((a + b) / 2), row: Math.floor((b - a) / 2) };
}

/** 땅이 화면에서 차지할 수 있는 최대 비율. 나머지는 가장자리의 여백이다. */
const FILL = 0.94;

/** 화면의 위와 아래에서 글자나 선택 창이 차지하는 높이. 땅은 그 사이에 놓는다. */
export interface Insets {
  readonly top: number;
  readonly bottom: number;
}

/** 땅 전체가 화면 안에 들어오도록 칸의 크기와 위치를 정한다. */
export function fitView(
  cols: number,
  rows: number,
  width: number,
  height: number,
  insets: Insets = { top: 0, bottom: 0 },
): View {
  const span = cols + rows;
  const available = Math.max(1, height - insets.top - insets.bottom);
  // 칸의 높이는 너비의 절반이다. 땅의 위쪽에는 건물이 솟을 자리로 칸 하나의 높이를 남긴다.
  // 세로 방향으로 필요한 길이는 땅(span / 4 칸 너비)과 남긴 자리(1 / 2 칸 너비)의 합이다.
  const tileW = Math.min((width * FILL) / (span / 2), (available * FILL) / (span / 4 + 0.5));
  const tileH = tileW / 2;
  const groundH = (span * tileH) / 2;
  return {
    originX: width / 2 + ((rows - cols) * tileW) / 4,
    originY: insets.top + (available - (groundH + tileH)) / 2 + tileH,
    tileW,
    tileH,
  };
}
