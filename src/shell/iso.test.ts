import { describe, expect, it } from 'vitest';
import { fitView, gridToScreen, screenToTile, type View } from './iso';

const view: View = { originX: 200, originY: 50, tileW: 64, tileH: 32 };

describe('gridToScreen', () => {
  it('(0, 0)은 origin에 놓인다', () => {
    expect(gridToScreen(view, 0, 0)).toEqual({ x: 200, y: 50 });
  });

  it('col이 늘면 오른쪽 아래로, row가 늘면 왼쪽 아래로 간다', () => {
    expect(gridToScreen(view, 1, 0)).toEqual({ x: 232, y: 66 });
    expect(gridToScreen(view, 0, 1)).toEqual({ x: 168, y: 66 });
  });
});

describe('screenToTile', () => {
  it('칸의 한가운데를 누르면 그 칸이 나온다', () => {
    for (const [col, row] of [[0, 0], [3, 1], [2, 7], [7, 7]] as const) {
      const center = gridToScreen(view, col + 0.5, row + 0.5);
      expect(screenToTile(view, center.x, center.y)).toEqual({ col, row });
    }
  });

  it('땅의 위쪽 꼭짓점보다 위를 누르면 땅 바깥의 칸이 나온다', () => {
    const tile = screenToTile(view, 200, 40);
    expect(tile.col < 0 || tile.row < 0).toBe(true);
  });
});

describe('fitView', () => {
  it('위와 아래에 남길 자리를 주면 땅이 그 사이에 들어온다', () => {
    const insets = { top: 80, bottom: 200 };
    const fitted = fitView(10, 8, 400, 800, insets);
    expect(gridToScreen(fitted, 0, 0).y).toBeGreaterThanOrEqual(insets.top);
    expect(gridToScreen(fitted, 10, 8).y).toBeLessThanOrEqual(800 - insets.bottom);
  });

  it('땅의 네 꼭짓점이 여백을 두고 화면 안에 들어온다', () => {
    for (const [width, height] of [[360, 800], [800, 360], [412, 915]] as const) {
      const fitted = fitView(8, 8, width, height);
      const corners = [
        gridToScreen(fitted, 0, 0),
        gridToScreen(fitted, 8, 0),
        gridToScreen(fitted, 8, 8),
        gridToScreen(fitted, 0, 8),
      ];
      for (const corner of corners) {
        expect(corner.x).toBeGreaterThanOrEqual(width * 0.02);
        expect(corner.x).toBeLessThanOrEqual(width * 0.98);
        expect(corner.y).toBeGreaterThanOrEqual(height * 0.02);
        expect(corner.y).toBeLessThanOrEqual(height * 0.98);
      }
    }
  });
});
