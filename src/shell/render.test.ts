import { describe, expect, it } from 'vitest';
import { LAYOUT } from '../core/layout';
import { gridToScreen, type View } from './iso';
import { focusAt, pick } from './render';

const view: View = { originX: 300, originY: 100, tileW: 64, tileH: 32 };
const { house, field, rack, yard } = LAYOUT.places;

const center = (plot: typeof house): { x: number; y: number } =>
  gridToScreen(view, plot.origin.col + plot.cols / 2, plot.origin.row + plot.rows / 2);

describe('pick', () => {
  it('곳의 한가운데를 누르면 그 곳이 나온다', () => {
    expect(pick(view, center(field).x, center(field).y)).toBe('field');
    expect(pick(view, center(rack).x, center(rack).y)).toBe('rack');
    expect(pick(view, center(yard).x, center(yard).y)).toBe('yard');
  });

  it('집의 벽을 누르면 집이 나온다', () => {
    const foot = gridToScreen(view, house.origin.col + house.cols / 2, house.origin.row + house.rows);
    expect(pick(view, foot.x, foot.y - 5)).toBe('house');
  });

  it('지붕이 가린 뒤쪽 칸의 자리를 눌러도 집이 나온다', () => {
    const behind = gridToScreen(view, house.origin.col + 1.5, house.origin.row - 0.5);
    expect(pick(view, behind.x, behind.y)).toBe('house');
  });

  it('땅 위로 솟은 말뚝을 눌러도 마당이 나온다', () => {
    const foot = gridToScreen(view, yard.origin.col + 1, yard.origin.row);
    expect(pick(view, foot.x, foot.y - view.tileH * 0.4)).toBe('yard');
  });

  it('빈 칸과 바다, 땅 바깥은 null이다', () => {
    const empty = gridToScreen(view, 0.5, 3.5);
    expect(pick(view, empty.x, empty.y)).toBeNull();
    const sea = gridToScreen(view, 9.5, 3.5);
    expect(pick(view, sea.x, sea.y)).toBeNull();
    expect(pick(view, 0, 0)).toBeNull();
  });
});

describe('focusAt', () => {
  it('곳마다 걸리는 포커스를 돌려준다', () => {
    expect(focusAt('field')).toBe('field');
    expect(focusAt('rack')).toBe('fishing');
    expect(focusAt('pigsty')).toBe('pigs');
    expect(focusAt('yard')).toBe('sword');
    expect(focusAt('house')).toBeNull();
  });
});
