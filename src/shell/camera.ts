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

/** 장면의 1픽셀이 화면의 몇 CSS 픽셀인지 정한다. 어떤 화면에서도 장면이 화면을 가득 채운다. */
export function scaleFor(view: Viewport, world: WorldSize): number {
  return Math.max(view.height / (world.h * VISIBLE_HEIGHT), view.width / world.w, view.height / world.h);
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
