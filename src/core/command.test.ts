import { describe, expect, it } from 'vitest';
import { applyCommand, type Command } from './command';
import { createInitialState, isOnBuilding } from './state';

const selectTile = (col: number, row: number): Command => ({
  type: 'select',
  target: { kind: 'tile', tile: { col, row } },
});
const selectHouse: Command = { type: 'select', target: { kind: 'house' } };
const selectNothing: Command = { type: 'select', target: null };

describe('select', () => {
  it('땅의 빈 칸을 고르면 그 칸이 선택된다', () => {
    const state = applyCommand(createInitialState(), selectTile(5, 6));
    expect(state.selected).toEqual({ kind: 'tile', tile: { col: 5, row: 6 } });
  });

  it('집을 고르면 집이 선택된다', () => {
    const state = applyCommand(createInitialState(), selectHouse);
    expect(state.selected).toEqual({ kind: 'house' });
  });

  it('집이 놓인 칸을 고르면 집이 선택된다', () => {
    const state = applyCommand(createInitialState(), selectTile(3, 3));
    expect(state.selected).toEqual({ kind: 'house' });
  });

  it('땅 바깥의 칸이나 아무것도 없는 곳을 고르면 선택이 풀린다', () => {
    const selected = applyCommand(createInitialState(), selectTile(1, 1));
    expect(applyCommand(selected, selectTile(-1, 3)).selected).toBeNull();
    expect(applyCommand(selected, selectNothing).selected).toBeNull();
  });

  it('바뀐 것이 없으면 같은 상태 객체를 돌려준다', () => {
    const initial = createInitialState();
    expect(applyCommand(initial, selectTile(99, 0))).toBe(initial);

    const tile = applyCommand(initial, selectTile(1, 1));
    expect(applyCommand(tile, selectTile(1, 1))).toBe(tile);

    const house = applyCommand(initial, selectHouse);
    expect(applyCommand(house, selectTile(2, 2))).toBe(house);
  });

  it('받은 상태를 고치지 않는다', () => {
    const initial = createInitialState();
    applyCommand(initial, selectTile(1, 1));
    expect(initial.selected).toBeNull();
  });
});

describe('isOnBuilding', () => {
  it('건물이 차지하는 칸만 참이다', () => {
    const { house } = createInitialState();
    expect(isOnBuilding(house, { col: 2, row: 2 })).toBe(true);
    expect(isOnBuilding(house, { col: 4, row: 3 })).toBe(true);
    expect(isOnBuilding(house, { col: 5, row: 3 })).toBe(false);
    expect(isOnBuilding(house, { col: 4, row: 4 })).toBe(false);
  });
});
