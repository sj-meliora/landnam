// 도형으로 그리는 그림들. 구운 그림으로 바꾸기 전까지 쓰는 임시 그림이다 (DP-1).
// 여기의 함수는 화면의 어디에 무엇을 그릴지만 알고, 게임의 규칙은 모른다.

import type { Plot } from '../core/layout';
import { gridToScreen, type Point, type View } from './iso';

export type Ctx = CanvasRenderingContext2D;

export const LINE = '#2a1f14';
export const HIGHLIGHT = '#ffe9a8';

export function lift(point: Point, height: number): Point {
  return { x: point.x, y: point.y - height };
}

export function along(a: Point, b: Point, t: number): Point {
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
}

/** 자리의 네 꼭짓점을 위, 오른쪽, 아래, 왼쪽 순서로 돌려준다. */
export function corners(view: View, plot: Plot): [Point, Point, Point, Point] {
  const { col, row } = plot.origin;
  return [
    gridToScreen(view, col, row),
    gridToScreen(view, col + plot.cols, row),
    gridToScreen(view, col + plot.cols, row + plot.rows),
    gridToScreen(view, col, row + plot.rows),
  ];
}

export function polygon(
  ctx: Ctx,
  points: readonly Point[],
  fill: string | null,
  stroke: string | null = null,
  lineWidth = 1,
): void {
  ctx.beginPath();
  points.forEach((point, index) => {
    if (index === 0) ctx.moveTo(point.x, point.y);
    else ctx.lineTo(point.x, point.y);
  });
  ctx.closePath();
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lineWidth;
    ctx.lineJoin = 'round';
    ctx.stroke();
  }
}

function line(ctx: Ctx, a: Point, b: Point, stroke: string, lineWidth: number): void {
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.strokeStyle = stroke;
  ctx.lineWidth = lineWidth;
  ctx.lineCap = 'round';
  ctx.stroke();
}

function ellipse(ctx: Ctx, center: Point, rx: number, ry: number, fill: string, stroke = LINE): void {
  ctx.beginPath();
  ctx.ellipse(center.x, center.y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 1;
  ctx.stroke();
}

/** 점이 다각형 안에 있는지 확인한다. 점에서 오른쪽으로 그은 반직선이 변과 만나는 횟수를 센다. */
export function contains(shape: readonly Point[], point: Point): boolean {
  let inside = false;
  for (let i = 0, j = shape.length - 1; i < shape.length; j = i++) {
    const a = shape[i]!;
    const b = shape[j]!;
    const crosses =
      a.y > point.y !== b.y > point.y &&
      point.x < a.x + ((point.y - a.y) / (b.y - a.y)) * (b.x - a.x);
    if (crosses) inside = !inside;
  }
  return inside;
}

// ---------------------------------------------------------------- 집

interface Face {
  readonly points: readonly Point[];
  readonly fill: string;
}

/**
 * 박공지붕을 얹은 긴 집의 보이는 면들. 뒤에 있는 면부터 그리는 순서로 돌려준다.
 * 용마루는 col 방향으로 놓인다.
 */
export function houseFaces(view: View, plot: Plot, snowy: boolean): Face[] {
  const wallH = view.tileH * 1.1;
  // 이 높이에서 뒤쪽 지붕면이 용마루에 정확히 가려지므로, 뒤쪽 지붕면은 그리지 않는다.
  const roofH = (plot.rows * view.tileH) / 2;
  const [top, right, bottom, left] = corners(view, plot);

  const eaveRight = lift(right, wallH);
  const eaveBottom = lift(bottom, wallH);
  const eaveLeft = lift(left, wallH);
  const ridgeLeft = lift(along(top, left, 0.5), wallH + roofH);
  const ridgeRight = lift(along(right, bottom, 0.5), wallH + roofH);

  return [
    { points: [left, bottom, eaveBottom, eaveLeft], fill: '#8a6a47' },
    { points: [bottom, right, eaveRight, eaveBottom], fill: '#6f5437' },
    { points: [eaveBottom, eaveRight, ridgeRight], fill: '#7d6040' },
    { points: [eaveLeft, eaveBottom, ridgeRight, ridgeLeft], fill: snowy ? '#e9eef0' : '#b89a5a' },
  ];
}

/** meatCount는 앞쪽 처마 밑에 걸린 훈제 고기의 수다. */
export function drawHouse(ctx: Ctx, view: View, plot: Plot, snowy: boolean, meatCount: number): void {
  for (const face of houseFaces(view, plot, snowy)) polygon(ctx, face.points, face.fill, LINE, 1.5);

  const wallH = view.tileH * 1.1;
  const [, , bottom, left] = corners(view, plot);
  // 문은 앞쪽 긴 벽의 가운데에 둔다.
  const doorA = along(left, bottom, 0.42);
  const doorB = along(left, bottom, 0.58);
  polygon(ctx, [doorA, doorB, lift(doorB, wallH * 0.75), lift(doorA, wallH * 0.75)], '#3b2a1b', LINE);

  // 훈제 고기는 문을 피해서 처마 밑에 건다.
  const slots = [0.08, 0.16, 0.24, 0.32, 0.68, 0.76, 0.84, 0.92];
  const size = view.tileH * 0.16;
  slots.slice(0, meatCount).forEach((t) => {
    const hook = lift(along(left, bottom, t), wallH * 0.92);
    line(ctx, hook, { x: hook.x, y: hook.y + size }, LINE, 1);
    ellipse(ctx, { x: hook.x, y: hook.y + size * 2 }, size * 0.7, size * 1.1, '#8c3b2f');
  });
}

/** 집 앞에 쌓은 곡식 자루. */
export function drawSacks(ctx: Ctx, view: View, at: Point, count: number): void {
  const r = view.tileH * 0.2;
  for (let i = 0; i < count; i++) {
    // 아래 줄에 네 개씩 놓고, 그 위에 엇갈려 쌓는다.
    const layer = Math.floor(i / 4);
    const index = i % 4;
    const center = {
      x: at.x + (index - 1.5 + (layer % 2) * 0.5) * r * 1.9,
      y: at.y - layer * r * 1.2 + index * r * 0.3,
    };
    ellipse(ctx, center, r, r * 0.8, '#cdb98a');
  }
}

// ---------------------------------------------------------------- 밭

export type FieldTile = 'crop' | 'stubble' | 'sown' | 'fallow' | 'snow';

const FIELD_FILL: Record<FieldTile, string> = {
  crop: '#d9b64a',
  stubble: '#9a8457',
  sown: '#5a4332',
  fallow: '#8a7a55',
  snow: '#dfe5e9',
};

export function drawFieldTile(ctx: Ctx, view: View, col: number, row: number, kind: FieldTile): void {
  const plot: Plot = { origin: { col, row }, cols: 1, rows: 1 };
  const [top, right, bottom, left] = corners(view, plot);
  polygon(ctx, [top, right, bottom, left], FIELD_FILL[kind], 'rgba(42, 31, 20, 0.35)');

  if (kind === 'crop') {
    // 이삭을 짧은 세로줄로 나타낸다.
    for (const [u, v] of [[0.3, 0.3], [0.7, 0.3], [0.5, 0.55], [0.3, 0.75], [0.7, 0.75]] as const) {
      const foot = gridToScreen(view, col + u, row + v);
      line(ctx, foot, lift(foot, view.tileH * 0.35), '#a9862a', 1.5);
    }
  }
  if (kind === 'sown') {
    // 고랑을 col 방향의 줄로 나타낸다.
    for (const v of [0.3, 0.6]) {
      line(ctx, gridToScreen(view, col + 0.1, row + v), gridToScreen(view, col + 0.9, row + v), '#3d2c20', 1);
    }
  }
}

// ---------------------------------------------------------------- 덕장

/** 생선을 말리는 덕장. fishCount는 널어놓은 생선의 수다. */
export function drawRack(ctx: Ctx, view: View, plot: Plot, fishCount: number): void {
  const { col, row } = plot.origin;
  const height = view.tileH * 1.3;
  const bars = [0.3, 1.0, 1.7];
  const perBar = 6;

  bars.forEach((offset, barIndex) => {
    const footA = gridToScreen(view, col + 0.15, row + offset);
    const footB = gridToScreen(view, col + plot.cols - 0.15, row + offset);
    const topA = lift(footA, height);
    const topB = lift(footB, height);
    line(ctx, footA, topA, '#5b4330', 2);
    line(ctx, footB, topB, '#5b4330', 2);
    line(ctx, topA, topB, '#5b4330', 2);

    const onThisBar = Math.max(0, Math.min(perBar, fishCount - barIndex * perBar));
    for (let i = 0; i < onThisBar; i++) {
      const hook = along(topA, topB, (i + 0.5) / perBar);
      ellipse(ctx, { x: hook.x, y: hook.y + view.tileH * 0.22 }, view.tileH * 0.06, view.tileH * 0.2, '#c9d3d6', '#6f7c80');
    }
  });
}

export const RACK_CAPACITY = 18;

// ---------------------------------------------------------------- 돼지우리

/** 돼지우리. sizes는 돼지마다의 크기(0부터 1까지)다. */
export function drawPigsty(ctx: Ctx, view: View, plot: Plot, sizes: readonly number[]): void {
  const [top, right, bottom, left] = corners(view, plot);
  polygon(ctx, [top, right, bottom, left], '#6b5a41', null);

  const railH = view.tileH * 0.35;
  const fence = (a: Point, b: Point): void => {
    line(ctx, lift(a, railH), lift(b, railH), '#4a3726', 2);
    line(ctx, lift(a, railH * 0.5), lift(b, railH * 0.5), '#4a3726', 1.5);
    for (const t of [0, 0.5, 1]) {
      const foot = along(a, b, t);
      line(ctx, foot, lift(foot, railH * 1.2), '#4a3726', 2.5);
    }
  };
  // 뒤쪽 울타리를 먼저 그리고, 돼지를 그린 뒤에 앞쪽 울타리를 그린다.
  fence(top, right);
  fence(top, left);

  const spots = [[0.5, 0.5], [1.4, 0.6], [0.7, 1.4], [1.5, 1.5], [1.0, 1.0], [0.3, 1.0]] as const;
  const { col, row } = plot.origin;
  sizes.slice(0, spots.length).forEach((size, index) => {
    const [u, v] = spots[index]!;
    const foot = gridToScreen(view, col + u, row + v);
    const r = view.tileH * (0.2 + size * 0.14);
    const body = { x: foot.x, y: foot.y - r * 0.7 };
    ellipse(ctx, body, r * 1.4, r * 0.9, '#dba3a0');
    ellipse(ctx, { x: body.x + r * 1.3, y: body.y - r * 0.1 }, r * 0.55, r * 0.5, '#dba3a0');
  });

  fence(left, bottom);
  fence(bottom, right);
}

// ---------------------------------------------------------------- 마당과 말뚝

/** 연습용 말뚝이 선 마당. notches는 말뚝에 난 칼자국의 수다. */
export function drawYard(ctx: Ctx, view: View, plot: Plot, notches: number, snowy: boolean): void {
  polygon(ctx, corners(view, plot), snowy ? '#cfd3cf' : '#9c8a66', null);

  // 말뚝은 마당의 한가운데에서 조금 비켜 세운다. 한가운데에 세우면 화면에서 집의 모서리와 한 줄로 겹친다.
  const foot = gridToScreen(view, plot.origin.col + 1.3, plot.origin.row + 0.8);
  const height = view.tileH * 1.2;
  const half = view.tileH * 0.13;
  polygon(
    ctx,
    [
      { x: foot.x - half, y: foot.y },
      { x: foot.x + half, y: foot.y },
      { x: foot.x + half, y: foot.y - height },
      { x: foot.x - half, y: foot.y - height },
    ],
    '#7a5a3c',
    LINE,
  );
  for (let i = 0; i < notches; i++) {
    const y = foot.y - height * (0.3 + (0.6 * i) / Math.max(1, NOTCH_CAPACITY - 1));
    const slant = i % 2 === 0 ? half * 0.5 : -half * 0.5;
    line(ctx, { x: foot.x - half * 0.8, y: y + slant }, { x: foot.x + half * 0.8, y: y - slant }, '#e7d7b5', 1.5);
  }
}

export const NOTCH_CAPACITY = 10;

// ---------------------------------------------------------------- 사람

/** 일하는 사람. foot은 발이 놓이는 화면의 점이다. */
export function drawPerson(ctx: Ctx, view: View, foot: Point): void {
  const height = view.tileH * 1.2;
  const half = view.tileH * 0.2;
  polygon(
    ctx,
    [
      { x: foot.x - half, y: foot.y },
      { x: foot.x + half, y: foot.y },
      { x: foot.x + half * 0.8, y: foot.y - height * 0.68 },
      { x: foot.x - half * 0.8, y: foot.y - height * 0.68 },
    ],
    '#7a3b2e',
    LINE,
  );
  ellipse(ctx, { x: foot.x, y: foot.y - height * 0.82 }, half * 0.8, half * 0.8, '#e0b88f');
}
