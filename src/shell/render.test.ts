import { describe, expect, it } from 'vitest';
import { createInitialState } from '../core/state';
import { gridToScreen, type View } from './iso';
import { pick } from './render';

const view: View = { originX: 200, originY: 100, tileW: 64, tileH: 32 };
const state = createInitialState();
const { house } = state;

describe('pick', () => {
  it('빈 칸의 한가운데를 누르면 그 칸이 나온다', () => {
    const center = gridToScreen(view, 6.5, 6.5);
    expect(pick(view, state, center.x, center.y)).toEqual({ kind: 'tile', tile: { col: 6, row: 6 } });
  });

  it('집의 벽을 누르면 집이 나온다', () => {
    // 앞쪽 긴 벽의 아랫변 가운데에서 조금 위.
    const foot = gridToScreen(view, house.origin.col + house.cols / 2, house.origin.row + house.rows);
    expect(pick(view, state, foot.x, foot.y - 5)).toEqual({ kind: 'house' });
  });

  it('지붕이 가린 뒤쪽 칸의 자리를 눌러도 집이 나온다', () => {
    // 집 바로 뒤에 있는 칸의 한가운데는 화면에서 지붕에 가려져 있다.
    const behind = gridToScreen(view, house.origin.col + 1.5, house.origin.row - 0.5);
    expect(pick(view, state, behind.x, behind.y)).toEqual({ kind: 'house' });
  });

  it('땅 바깥을 누르면 땅 바깥의 칸이 나온다', () => {
    const target = pick(view, state, 0, 0);
    expect(target.kind).toBe('tile');
  });
});
