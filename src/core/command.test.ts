import { describe, expect, it } from 'vitest';
import { advance } from './advance';
import { SEASON_DAY } from './calendar';
import { applyCommand, type Command } from './command';
import { createInitialState, isOnBuilding, type GameState } from './state';

const selectTile = (col: number, row: number): Command => ({
  type: 'select',
  target: { kind: 'tile', tile: { col, row } },
});
const selectHouse: Command = { type: 'select', target: { kind: 'house' } };
const selectNothing: Command = { type: 'select', target: null };

const at = (overrides: Partial<GameState>): GameState => ({ ...createInitialState(), ...overrides });

describe('setFocus', () => {
  it('포커스를 건다', () => {
    const state = applyCommand(createInitialState(), { type: 'setFocus', focus: 'fishing' });
    expect(state.focus).toBe('fishing');
  });

  it('포커스를 걸어도 멈춘 지점은 넘어가지 않는다', () => {
    const state = applyCommand(createInitialState(), { type: 'setFocus', focus: 'fishing' });
    expect(state.pending).toEqual({ kind: 'homecoming' });
  });

  it('겨울에는 밭일을 걸 수 없다', () => {
    const winter = at({ day: SEASON_DAY.firstFrost, standingCrop: 0 });
    expect(applyCommand(winter, { type: 'setFocus', focus: 'field' })).toBe(winter);
  });

  it('곡식을 다 거둔 가을에는 밭일을 걸 수 없다', () => {
    const state = at({ standingCrop: 0 });
    expect(applyCommand(state, { type: 'setFocus', focus: 'field' })).toBe(state);
  });

  it('돼지가 없으면 돼지 치기를 걸 수 없다', () => {
    const state = at({ pigs: [] });
    expect(applyCommand(state, { type: 'setFocus', focus: 'pigs' })).toBe(state);
  });

  it('소집된 뒤에는 포커스를 바꿀 수 없다', () => {
    const state = at({ day: SEASON_DAY.muster, pending: { kind: 'muster' }, focus: 'sword' });
    expect(applyCommand(state, { type: 'setFocus', focus: 'fishing' })).toBe(state);
  });
});

describe('slaughter', () => {
  it('고기가 많은 돼지부터 잡아서 식량으로 바꾼다', () => {
    const state = at({ food: 5, pigs: [{ meat: 30 }, { meat: 50 }, { meat: 40 }] });
    const next = applyCommand(state, { type: 'slaughter', count: 2 });
    expect(next.pigs).toEqual([{ meat: 30 }]);
    expect(next.food).toBe(5 + 50 + 40);
  });

  it('가진 것보다 많이 잡으라고 하면 있는 만큼만 잡는다', () => {
    const next = applyCommand(createInitialState(), { type: 'slaughter', count: 10 });
    expect(next.pigs).toEqual([]);
  });

  it('마지막 돼지를 잡으면 돼지 치기 포커스가 풀린다', () => {
    const state = at({ focus: 'pigs', pigs: [{ meat: 30 }] });
    expect(applyCommand(state, { type: 'slaughter', count: 1 }).focus).toBeNull();
  });

  it('0마리나 음수는 아무 일도 하지 않는다', () => {
    const state = createInitialState();
    expect(applyCommand(state, { type: 'slaughter', count: 0 })).toBe(state);
    expect(applyCommand(state, { type: 'slaughter', count: -1 })).toBe(state);
  });
});

describe('resume', () => {
  it('포커스가 걸려 있으면 멈춘 지점을 넘기고 시간이 다시 흐른다', () => {
    const focused = applyCommand(createInitialState(), { type: 'setFocus', focus: 'sword' });
    const resumed = applyCommand(focused, { type: 'resume' });
    expect(resumed.pending).toBeNull();
    expect(advance(resumed, 3).day).toBe(3);
  });

  it('포커스가 없으면 넘어가지 않는다', () => {
    const state = createInitialState();
    expect(applyCommand(state, { type: 'resume' })).toBe(state);
  });

  it('할 일이 없어진 포커스로는 넘어가지 않는다', () => {
    const state = at({ focus: 'field', standingCrop: 0, pending: { kind: 'focusDone', focus: 'field' } });
    expect(applyCommand(state, { type: 'resume' })).toBe(state);
  });

  it('소집은 넘길 수 없다', () => {
    const state = at({ day: SEASON_DAY.muster, pending: { kind: 'muster' }, focus: 'sword' });
    expect(applyCommand(state, { type: 'resume' })).toBe(state);
  });
});

describe('select', () => {
  it('땅의 빈 칸을 고르면 그 칸이 선택된다', () => {
    const state = applyCommand(createInitialState(), selectTile(5, 6));
    expect(state.selected).toEqual({ kind: 'tile', tile: { col: 5, row: 6 } });
  });

  it('집을 고르거나 집이 놓인 칸을 고르면 집이 선택된다', () => {
    expect(applyCommand(createInitialState(), selectHouse).selected).toEqual({ kind: 'house' });
    expect(applyCommand(createInitialState(), selectTile(3, 3)).selected).toEqual({ kind: 'house' });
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
