// 넓은 장면의 어느 부분을 화면에 보여 줄지 정한다. 장면은 화면보다 크고, 끌어서 둘러본다.

export interface Camera {
  /** 화면 한가운데에 오는 장면의 점(장면의 픽셀). */
  readonly x: number;
  readonly y: number;
}

export interface Viewport {
  readonly width: number;
  readonly height: number;
}

export interface WorldSize {
  readonly w: number;
  readonly h: number;
}

/** 화면의 높이에 장면의 높이 중 이만큼이 담긴다. */
export const VISIBLE_HEIGHT = 0.5;

/** 가장 가까이 당겨 볼 때의 배율. 기본 배율에 대한 비다. */
export const MAX_ZOOM = 1.6;

/** 기본 배율의 상한. 세로로 긴 화면이나 태블릿에서 그림이 지나치게 커져서 흐려지지 않게 한다. */
const MAX_BASE_SCALE = 0.45;

/** 배율을 바꾸지 않았을 때의 배율. */
function baseScale(view: Viewport, world: WorldSize): number {
  return Math.min(view.height / (world.h * VISIBLE_HEIGHT), MAX_BASE_SCALE);
}

/** 장면이 화면을 빈 곳 없이 채우는 가장 작은 배율. */
function coverScale(view: Viewport, world: WorldSize): number {
  return Math.max(view.width / world.w, view.height / world.h);
}

/**
 * 장면의 1픽셀이 화면의 몇 CSS 픽셀인지 정한다. 어떤 화면에서도 장면이 화면을 가득 채운다.
 * zoom은 두 손가락으로 바꾸는 배율이고, 1이 기본이다.
 */
export function scaleFor(view: Viewport, world: WorldSize, zoom = 1): number {
  return Math.max(baseScale(view, world) * zoom, coverScale(view, world));
}

/** 배율을 쓸 수 있는 범위에 가둔다. 가장 멀리서는 장면의 너비나 높이가 화면에 다 담긴다. */
export function clampZoom(zoom: number, view: Viewport, world: WorldSize): number {
  const least = coverScale(view, world) / baseScale(view, world);
  return Math.min(MAX_ZOOM, Math.max(Math.min(1, least), zoom));
}

/** 화면이 장면 바깥을 비추지 않게 가둔다. */
export function clampCamera(camera: Camera, view: Viewport, world: WorldSize, scale: number): Camera {
  const halfW = view.width / scale / 2;
  const halfH = view.height / scale / 2;
  return {
    x: Math.min(Math.max(camera.x, halfW), Math.max(halfW, world.w - halfW)),
    y: Math.min(Math.max(camera.y, halfH), Math.max(halfH, world.h - halfH)),
  };
}

/** 화면의 점을 장면의 점으로 바꾼다. */
export function toWorld(camera: Camera, view: Viewport, scale: number, sx: number, sy: number): { x: number; y: number } {
  return { x: camera.x + (sx - view.width / 2) / scale, y: camera.y + (sy - view.height / 2) / scale };
}

/** 장면의 점을 화면의 점으로 바꾼다. */
export function toScreen(camera: Camera, view: Viewport, scale: number, wx: number, wy: number): { x: number; y: number } {
  return { x: (wx - camera.x) * scale + view.width / 2, y: (wy - camera.y) * scale + view.height / 2 };
}
