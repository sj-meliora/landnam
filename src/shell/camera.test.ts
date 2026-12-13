import { describe, expect, it } from 'vitest';
import { clampCamera, clampZoom, MAX_ZOOM, scaleFor, toScreen, toWorld } from './camera';

const world = { w: 4096, h: 2304 };

describe('scaleFor', () => {
  it('가로 화면에서는 장면의 높이 절반이 화면에 담긴다', () => {
    expect(scaleFor({ width: 915, height: 412 }, world)).toBeCloseTo(412 / 1152);
  });

  it('어떤 화면에서도 장면이 화면을 가득 채운다', () => {
    for (const view of [{ width: 915, height: 412 }, { width: 412, height: 915 }, { width: 3000, height: 300 }]) {
      const scale = scaleFor(view, world);
      expect(world.w * scale).toBeGreaterThanOrEqual(view.width - 1e-6);
      expect(world.h * scale).toBeGreaterThanOrEqual(view.height - 1e-6);
    }
  });
});

describe('clampCamera', () => {
  const view = { width: 915, height: 412 };
  const scale = scaleFor(view, world);

  it('장면의 바깥이 보이지 않게 가둔다', () => {
    const c = clampCamera({ x: -500, y: 99999 }, view, world, scale);
    expect(toWorld(c, view, scale, 0, 0).x).toBeCloseTo(0);
    expect(toWorld(c, view, scale, view.width, view.height).y).toBeCloseTo(world.h);
  });

  it('안쪽에 있는 화면은 그대로 둔다', () => {
    expect(clampCamera({ x: 2000, y: 1200 }, view, world, scale)).toEqual({ x: 2000, y: 1200 });
  });

  it('화면과 장면의 점을 서로 바꿀 수 있다', () => {
    const c = { x: 2000, y: 1200 };
    const p = toWorld(c, view, scale, 100, 300);
    const back = toScreen(c, view, scale, p.x, p.y);
    expect(back.x).toBeCloseTo(100);
    expect(back.y).toBeCloseTo(300);
  });
});

describe('clampZoom', () => {
  const view = { width: 915, height: 412 };
  const world = { w: 4096, h: 2304 };

  it('가장 멀리서도 장면이 화면을 가득 채운다', () => {
    const zoom = clampZoom(0.1, view, world);
    const scale = scaleFor(view, world, zoom);
    expect(scale * world.w).toBeGreaterThanOrEqual(view.width - 0.001);
    expect(scale * world.h).toBeGreaterThanOrEqual(view.height - 0.001);
    expect(zoom).toBeLessThan(1);
  });

  it('당겨 보는 데에는 상한이 있다', () => {
    expect(clampZoom(9, view, world)).toBe(MAX_ZOOM);
  });
});
