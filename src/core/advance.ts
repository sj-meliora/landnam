// 시간을 하루씩 진행하고, 멈추는 지점을 판정한다 (DP-5).
// 코어는 시계를 모른다. 며칠을 진행할지는 껍데기가 정해서 알려 준다.

import { SEASON_DAY, seasonOf } from './calendar';
import { RULES } from './rules';
import { canFocus, type Decision, type GameState } from './state';

/**
 * 최대 days일을 진행한 상태를 돌려준다.
 * 답을 기다리는 지점에 닿으면 거기서 멈추고, 남은 날은 버린다.
 */
export function advance(state: GameState, days: number): GameState {
  let current = state;
  for (let i = 0; i < Math.floor(days) && current.pending === null; i++) {
    current = step(current);
  }
  return current;
}

function step(state: GameState): GameState {
  const worked = work(state);
  const fed = eat(worked);
  const day = state.day + 1;
  const next: GameState = { ...fed, day };

  // 같은 날에 여러 지점이 겹치면 계절의 고비가 우선한다.
  const season = seasonStop(day);
  if (season) return enterSeason(next, season);
  if (fed.hungry && !state.hungry) return { ...next, pending: { kind: 'outOfFood' } };
  if (next.focus && !canFocus(next, next.focus)) {
    return { ...next, pending: { kind: 'focusDone', focus: next.focus } };
  }
  return next;
}

/** 걸어 둔 포커스의 하루치 일을 한다. */
function work(state: GameState): GameState {
  const season = seasonOf(state.day);
  switch (state.focus) {
    case null:
      return state;
    case 'field': {
      if (season === 'autumn') {
        const harvested = Math.min(RULES.harvestPerDay, state.standingCrop);
        return {
          ...state,
          standingCrop: state.standingCrop - harvested,
          food: state.food + harvested,
        };
      }
      if (season === 'sowing') return { ...state, sownDays: state.sownDays + 1 };
      return state;
    }
    case 'fishing': {
      const caught = season === 'midwinter' ? RULES.fishPerDayIced : RULES.fishPerDay;
      return { ...state, food: state.food + caught };
    }
    case 'pigs': {
      if (state.pigs.length === 0) return state;
      if (season === 'autumn') {
        const pigs = state.pigs.map((pig) => ({
          meat: Math.min(RULES.pigMeatMax, pig.meat + RULES.fattenPerDay),
        }));
        return { ...state, pigs };
      }
      return { ...state, pigCareDays: state.pigCareDays + 1 };
    }
    case 'sword':
      return { ...state, skill: state.skill + RULES.skillPerDay };
  }
}

/** 식구와 돼지가 하루치를 먹는다. 모자라면 굶주린다. */
function eat(state: GameState): GameState {
  const need = RULES.householdFoodPerDay + pigFeed(state);
  if (state.food >= need) return { ...state, food: state.food - need, hungry: false };

  // 있는 것은 사람이 먼저 먹고, 돼지는 굶는다.
  const pigs = pigsNeedFeed(state.day)
    ? state.pigs.map((pig) => ({
        meat: Math.max(RULES.pigMeatMin, pig.meat - RULES.hungryPigMeatLossPerDay),
      }))
    : state.pigs;
  return {
    ...state,
    food: 0,
    pigs,
    skill: Math.max(0, state.skill - RULES.hungrySkillLossPerDay),
    hungry: true,
    hungryDays: state.hungryDays + 1,
  };
}

/** 돼지는 첫서리부터 파종까지 먹이가 든다. 그 밖의 철에는 스스로 먹는다. */
function pigsNeedFeed(day: number): boolean {
  return day >= SEASON_DAY.firstFrost && day < SEASON_DAY.sowing;
}

function pigFeed(state: GameState): number {
  return pigsNeedFeed(state.day) ? state.pigs.length * RULES.pigFeedPerDay : 0;
}

function seasonStop(day: number): Decision | null {
  switch (day) {
    case SEASON_DAY.firstFrost:
      return { kind: 'firstFrost' };
    case SEASON_DAY.midwinter:
      return { kind: 'midwinter' };
    case SEASON_DAY.thaw:
      return { kind: 'thaw' };
    case SEASON_DAY.sowing:
      return { kind: 'sowing' };
    case SEASON_DAY.muster:
      return { kind: 'muster' };
    default:
      return null;
  }
}

function enterSeason(state: GameState, decision: Decision): GameState {
  // 첫서리가 내리면 거두지 못한 곡식을 잃는다.
  const standingCrop = decision.kind === 'firstFrost' ? 0 : state.standingCrop;
  const next = { ...state, standingCrop, pending: decision };
  // 철이 바뀌어서 할 수 없게 된 포커스는 푼다.
  return next.focus && !canFocus(next, next.focus) ? { ...next, focus: null } : next;
}
