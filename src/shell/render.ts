// 코어 상태를 받아서 도형으로 그린다.
// 구운 그림으로 바꾸기 전까지 쓰는 임시 그림이다 (DP-1).

import type { Building, GameState, Target } from '../core/state';
import type { Surface } from './canvas';
import { gridToScreen, screenToTile, type Point, type View } from './iso';

const COLOR = {
  background: '#2f3b2a',
  grassA: '#6f8f4e',
  grassB: '#688849',
  grassEdge: '#4d6938',
  selectedFill: 'rgba(255, 236, 170, 0.45)',
  selectedLine: '#ffe9a8',
  wallLeft: '#8a6a47',
  wallRight: '#6f5437',
  door: '#3b2a1b',
  roofFront: '#b89a5a',
  gable: '#7d6040',
  outline: '#2a1f14',
} as const;

export function render(surface: Surface, view: View, state: GameState): void {
  const { ctx, width, height } = surface;
  ctx.fillStyle = COLOR.background;
  ctx.fillRect(0, 0, width, height);

  drawGround(ctx, view, state);

  if (state.selected?.kind === 'tile') {
    const { col, row } = state.selected.tile;
    fillPolygon(ctx, tileCorners(view, col, row, 1, 1), COLOR.selectedFill, COLOR.selectedLine, 2);
  }

  drawHouse(ctx, view, state.house, state.selected?.kind === 'house');
}

/**
 * 화면의 점에 그려진 대상을 돌려준다.
 * 집은 뒤쪽의 칸을 가리므로, 집의 그림을 먼저 확인하고 그다음에 땅의 칸을 확인한다.
 */
export function pick(view: View, state: GameState, x: number, y: number): Target {
  const point = { x, y };
  if (houseFaces(view, state.house).some((face) => contains(face.points, point))) {
    return { kind: 'house' };
  }
  return { kind: 'tile', tile: screenToTile(view, x, y) };
}

function drawGround(ctx: CanvasRenderingContext2D, view: View, state: GameState): void {
  for (let row = 0; row < state.rows; row++) {
    for (let col = 0; col < state.cols; col++) {
      const fill = (col + row) % 2 === 0 ? COLOR.grassA : COLOR.grassB;
      fillPolygon(ctx, tileCorners(view, col, row, 1, 1), fill, COLOR.grassEdge, 1);
    }
  }
}

interface Face {
  readonly points: readonly Point[];
  readonly fill: string;
}

/**
 * 박공지붕을 얹은 긴 집의 보이는 면들. 뒤에 있는 면부터 그리는 순서로 돌려준다.
 * 용마루는 col 방향으로 놓인다.
 */
function houseFaces(view: View, house: Building): Face[] {
  const wallH = view.tileH * 1.1;
  // 이 높이에서 뒤쪽 지붕면이 용마루에 정확히 가려지므로, 뒤쪽 지붕면은 그리지 않는다.
  const roofH = (house.rows * view.tileH) / 2;
  const [, right, bottom, left] = tileCorners(
    view,
    house.origin.col,
    house.origin.row,
    house.cols,
    house.rows,
  );
  const top = gridToScreen(view, house.origin.col, house.origin.row);

  const eaveRight = lift(right, wallH);
  const eaveBottom = lift(bottom, wallH);
  const eaveLeft = lift(left, wallH);
  const ridgeLeft = lift(midpoint(top, left), wallH + roofH);
  const ridgeRight = lift(midpoint(right, bottom), wallH + roofH);

  return [
    { points: [left, bottom, eaveBottom, eaveLeft], fill: COLOR.wallLeft },
    { points: [bottom, right, eaveRight, eaveBottom], fill: COLOR.wallRight },
    { points: [eaveBottom, eaveRight, ridgeRight], fill: COLOR.gable },
    { points: [eaveLeft, eaveBottom, ridgeRight, ridgeLeft], fill: COLOR.roofFront },
  ];
}

function drawHouse(
  ctx: CanvasRenderingContext2D,
  view: View,
  house: Building,
  selected: boolean,
): void {
  const line = selected ? COLOR.selectedLine : COLOR.outline;
  const lineWidth = selected ? 2.5 : 1.5;
  for (const face of houseFaces(view, house)) {
    fillPolygon(ctx, face.points, face.fill, line, lineWidth);
  }

  // 문은 앞쪽 긴 벽의 가운데에 둔다.
  const wallH = view.tileH * 1.1;
  const left = gridToScreen(view, house.origin.col, house.origin.row + house.rows);
  const bottom = gridToScreen(view, house.origin.col + house.cols, house.origin.row + house.rows);
  const doorA = along(left, bottom, 0.42);
  const doorB = along(left, bottom, 0.58);
  fillPolygon(
    ctx,
    [doorA, doorB, lift(doorB, wallH * 0.75), lift(doorA, wallH * 0.75)],
    COLOR.door,
    COLOR.outline,
    1,
  );
}

/** 칸 묶음의 네 꼭짓점을 위, 오른쪽, 아래, 왼쪽 순서로 돌려준다. */
function tileCorners(
  view: View,
  col: number,
  row: number,
  cols: number,
  rows: number,
): [Point, Point, Point, Point] {
  return [
    gridToScreen(view, col, row),
    gridToScreen(view, col + cols, row),
    gridToScreen(view, col + cols, row + rows),
    gridToScreen(view, col, row + rows),
  ];
}

function lift(point: Point, height: number): Point {
  return { x: point.x, y: point.y - height };
}

function midpoint(a: Point, b: Point): Point {
  return along(a, b, 0.5);
}

function along(a: Point, b: Point, t: number): Point {
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
}

/** 점이 다각형 안에 있는지 확인한다. 점에서 오른쪽으로 그은 반직선이 변과 만나는 횟수를 센다. */
function contains(polygon: readonly Point[], point: Point): boolean {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const a = polygon[i]!;
    const b = polygon[j]!;
    const crosses =
      a.y > point.y !== b.y > point.y &&
      point.x < a.x + ((point.y - a.y) / (b.y - a.y)) * (b.x - a.x);
    if (crosses) inside = !inside;
  }
  return inside;
}

function fillPolygon(
  ctx: CanvasRenderingContext2D,
  points: readonly Point[],
  fill: string,
  stroke: string,
  lineWidth: number,
): void {
  ctx.beginPath();
  points.forEach((point, index) => {
    if (index === 0) ctx.moveTo(point.x, point.y);
    else ctx.lineTo(point.x, point.y);
  });
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = stroke;
  ctx.lineWidth = lineWidth;
  ctx.lineJoin = 'round';
  ctx.stroke();
}
