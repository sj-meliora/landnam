import { describe, expect, it } from 'vitest';
import { advance } from './advance';
import { SEASON_DAY } from './calendar';
import { RULES } from './rules';
import { createInitialState, type Focus, type GameState } from './state';

/** 멈춘 지점이 없고 식량이 넉넉한 상태를 만든다. */
function running(overrides: Partial<GameState> = {}): GameState {
  return { ...createInitialState(), pending: null, food: 1000, ...overrides };
}

const withFocus = (focus: Focus, overrides: Partial<GameState> = {}): GameState =>
  running({ focus, ...overrides });

describe('advance', () => {
  it('답을 기다리는 동안에는 시간이 흐르지 않는다', () => {
    const initial = createInitialState();
    expect(advance(initial, 10)).toBe(initial);
  });

  it('요청한 날수만큼 진행한다', () => {
    expect(advance(withFocus('sword'), 7).day).toBe(7);
  });

  it('식구가 날마다 식량을 먹는다', () => {
    const state = advance(withFocus('sword', { food: 100 }), 10);
    expect(state.food).toBe(100 - 10 * RULES.householdFoodPerDay);
  });
});

describe('포커스', () => {
  it('밭일은 가을에 곡식을 거둔다', () => {
    const state = advance(withFocus('field', { food: 100 }), 5);
    expect(state.standingCrop).toBe(RULES.start.standingCrop - 5 * RULES.harvestPerDay);
    expect(state.food).toBe(100 + 5 * (RULES.harvestPerDay - RULES.householdFoodPerDay));
  });

  it('밭일은 파종 뒤에 씨를 뿌린 날수를 늘린다', () => {
    const state = advance(withFocus('field', { day: SEASON_DAY.sowing }), 12);
    expect(state.sownDays).toBe(12);
  });

  it('낚시는 바다가 언 동안 수확이 준다', () => {
    const open = advance(withFocus('fishing', { food: 100, pigs: [] }), 1);
    expect(open.food).toBe(100 + RULES.fishPerDay - RULES.householdFoodPerDay);

    const iced = advance(withFocus('fishing', { food: 100, pigs: [], day: SEASON_DAY.midwinter }), 1);
    expect(iced.food).toBe(100 + RULES.fishPerDayIced - RULES.householdFoodPerDay);
  });

  it('돼지 치기는 가을에 돼지를 상한까지 살찌운다', () => {
    const state = advance(withFocus('pigs', { pigs: [{ meat: 30 }, { meat: 59.5 }] }), 10);
    expect(state.pigs).toEqual([{ meat: 35 }, { meat: RULES.pigMeatMax }]);
  });

  it('돼지 치기는 첫서리 뒤에 돌본 날수를 늘린다', () => {
    const state = advance(withFocus('pigs', { day: SEASON_DAY.firstFrost }), 8);
    expect(state.pigCareDays).toBe(8);
    expect(state.pigs).toEqual(createInitialState().pigs);
  });

  it('검술 연습은 무술을 늘린다', () => {
    expect(advance(withFocus('sword'), 9).skill).toBe(9 * RULES.skillPerDay);
  });
});

describe('돼지의 먹이', () => {
  it('가을에는 먹이가 들지 않는다', () => {
    const state = advance(withFocus('sword', { food: 100 }), 1);
    expect(state.food).toBe(100 - RULES.householdFoodPerDay);
  });

  it('첫서리부터 파종까지는 한 마리마다 먹이가 든다', () => {
    const state = advance(withFocus('sword', { food: 100, day: SEASON_DAY.firstFrost }), 1);
    expect(state.food).toBe(100 - RULES.householdFoodPerDay - 3 * RULES.pigFeedPerDay);
  });
});

describe('멈추는 지점', () => {
  it('계절의 고비에서 멈추고, 남은 날은 버린다', () => {
    const state = advance(withFocus('sword'), 500);
    expect(state.day).toBe(SEASON_DAY.firstFrost);
    expect(state.pending).toEqual({ kind: 'firstFrost' });
  });

  it('계절의 고비를 차례로 거쳐서 소집에서 끝난다', () => {
    let state = withFocus('sword', { food: 5000 });
    const kinds: string[] = [];
    while (state.pending?.kind !== 'muster') {
      state = advance({ ...state, pending: null }, 500);
      kinds.push(state.pending!.kind);
    }
    expect(kinds).toEqual(['firstFrost', 'midwinter', 'thaw', 'sowing', 'muster']);
    expect(state.day).toBe(SEASON_DAY.muster);
  });

  it('첫서리가 내리면 거두지 못한 곡식을 잃고, 밭일 포커스가 풀린다', () => {
    const state = advance(withFocus('field', { day: SEASON_DAY.firstFrost - 2 }), 10);
    expect(state.pending).toEqual({ kind: 'firstFrost' });
    expect(state.standingCrop).toBe(0);
    expect(state.focus).toBeNull();
  });

  it('곡식을 다 거두면 멈춘다', () => {
    const state = advance(withFocus('field', { standingCrop: RULES.harvestPerDay * 2.5 }), 30);
    expect(state.day).toBe(3);
    expect(state.standingCrop).toBe(0);
    expect(state.pending).toEqual({ kind: 'focusDone', focus: 'field' });
  });

  it('돼지가 모두 상한까지 살찌면 멈춘다', () => {
    const state = advance(withFocus('pigs', { pigs: [{ meat: 59 }] }), 30);
    expect(state.day).toBe(2);
    expect(state.pending).toEqual({ kind: 'focusDone', focus: 'pigs' });
  });

  it('식량이 떨어지면 멈춘다', () => {
    const state = advance(withFocus('sword', { food: RULES.householdFoodPerDay * 2 + 1 }), 30);
    expect(state.day).toBe(3);
    expect(state.food).toBe(0);
    expect(state.pending).toEqual({ kind: 'outOfFood' });
  });

  it('굶주리는 동안에는 식량이 떨어졌다고 다시 멈추지 않는다', () => {
    const stopped = advance(withFocus('sword', { food: 1 }), 30);
    const state = advance({ ...stopped, pending: null }, 5);
    expect(state.day).toBe(stopped.day + 5);
    expect(state.pending).toBeNull();
  });

  it('굶주림에서 벗어났다가 다시 식량이 떨어지면 또 멈춘다', () => {
    const hungry = advance(withFocus('sword', { food: 0 }), 1);
    const fed = advance({ ...hungry, pending: null, food: RULES.householdFoodPerDay * 2 }, 1);
    expect(fed.hungry).toBe(false);
    expect(advance(fed, 5).pending).toEqual({ kind: 'outOfFood' });
  });
});

describe('굶주림', () => {
  it('굶주린 날에는 무술이 줄고, 굶주린 날수가 는다', () => {
    const hungry = advance(withFocus('pigs', { food: 0, skill: 10, day: SEASON_DAY.firstFrost }), 1);
    expect(hungry.skill).toBe(10 - RULES.hungrySkillLossPerDay);
    expect(hungry.hungryDays).toBe(1);
  });

  it('먹이를 못 받은 돼지는 하한까지 여윈다', () => {
    const base = withFocus('pigs', {
      food: 0,
      day: SEASON_DAY.firstFrost,
      pigs: [{ meat: 30 }, { meat: 10.5 }],
    });
    const state = advance({ ...advance(base, 1), pending: null }, 1);
    expect(state.pigs).toEqual([{ meat: 28 }, { meat: RULES.pigMeatMin }]);
  });
});
