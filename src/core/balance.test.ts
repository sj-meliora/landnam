// 수치가 의도한 고민을 만드는지 확인한다. rules.ts의 수치를 고치면 이 테스트로 다시 확인한다.

import { describe, expect, it } from 'vitest';
import { armsRankOf } from './arms';
import type { Command } from './command';
import { RULES } from './rules';
import { playThrough, type Policy } from './playthrough';
import { canFocus, type Focus, type GameState } from './state';

/** 앞에서부터 차례로 보아서 처음으로 걸 수 있는 포커스를 건다. */
const prefer = (state: GameState, ...focuses: Focus[]): Command[] => {
  const focus = focuses.find((candidate) => canFocus(state, candidate));
  return focus ? [{ type: 'setFocus', focus }] : [];
};

/** 식량이 떨어지면 돼지를 한 마리 잡고, 돼지가 없으면 낚시로 돌린다. */
const whenOutOfFood = (state: GameState): Command[] =>
  state.pigs.length > 0 ? [{ type: 'slaughter', count: 1 }] : prefer(state, 'fishing');

export const POLICIES: Record<string, Policy> = {
  /** 한 해 내내 낚시만 한다. */
  낚시만: (state) => prefer(state, 'fishing'),

  /** 한 해 내내 검술만 한다. 식량이 떨어지면 돼지를 잡고, 돼지가 없으면 굶는다. */
  검술만: (state) => [
    ...(state.pending?.kind === 'outOfFood' ? [{ type: 'slaughter', count: 1 } as const] : []),
    ...prefer(state, 'sword'),
  ],

  /** 곡식을 거두고 돼지를 모두 잡은 뒤에 검술만 한다. 식량이 떨어지면 낚시로 돌린다. */
  전사: (state) => {
    switch (state.pending?.kind) {
      case 'homecoming':
        return prefer(state, 'field');
      case 'firstFrost':
        return [{ type: 'slaughter', count: 99 }, ...prefer(state, 'sword')];
      case 'outOfFood':
        return prefer(state, 'fishing');
      default:
        return prefer(state, 'sword');
    }
  },

  /** 곡식을 거두고 돼지를 살찌운 뒤에, 돼지를 모두 남기고 살림에만 힘쓴다. */
  농부: (state) => {
    switch (state.pending?.kind) {
      case 'homecoming':
        return prefer(state, 'field');
      case 'focusDone':
        return prefer(state, 'pigs', 'fishing');
      case 'firstFrost':
      case 'thaw':
        return prefer(state, 'fishing');
      case 'midwinter':
        return prefer(state, 'pigs');
      case 'sowing':
        return prefer(state, 'field');
      case 'outOfFood':
        return prefer(state, 'fishing');
      default:
        return [];
    }
  },

  /** 곡식을 거두고 돼지를 살찌운 뒤에, 한 마리만 잡고 낚시와 검술을 번갈아 한다. */
  균형: (state) => {
    switch (state.pending?.kind) {
      case 'homecoming':
        return prefer(state, 'field');
      case 'focusDone':
        return prefer(state, 'pigs', 'fishing');
      case 'firstFrost':
        return [{ type: 'slaughter', count: 1 }, ...prefer(state, 'fishing')];
      case 'midwinter':
        return prefer(state, 'sword');
      case 'thaw':
        return prefer(state, 'fishing');
      case 'sowing':
        return prefer(state, 'field');
      case 'outOfFood':
        return whenOutOfFood(state);
      default:
        return [];
    }
  },
};

/** 균형 잡힌 방침과 같지만, 봄에 씨를 뿌리는 대신 출진에 맞춰서 몸을 만든다. */
POLICIES['봄 단련'] = (state) =>
  state.pending?.kind === 'sowing' ? prefer(state, 'sword') : POLICIES['균형']!(state);

const play = (name: string): GameState => playThrough(POLICIES[name]!);

describe('수치의 균형', () => {
  it('낚시만 하면 굶지는 않지만 농부(본디)로 남는다', () => {
    const end = play('낚시만');
    expect(end.hungryDays).toBe(0);
    expect(armsRankOf(end.armsExperience)).toBe('bondi');
  });

  it('검술만 하면 돼지를 다 잡고도 오래 굶어서, 쇠약한 몸으로 소집된다', () => {
    const end = play('검술만');
    expect(end.pigs).toHaveLength(0);
    expect(end.hungryDays).toBeGreaterThan(60);
    expect(end.condition).toBe(RULES.condition.min);
  });

  it('전사는 농부보다 무술이 높고, 농부는 전사보다 다음 해의 살림이 낫다', () => {
    const warrior = play('전사');
    const farmer = play('농부');
    expect(armsRankOf(warrior.armsExperience)).toBe('vigr');
    expect(armsRankOf(farmer.armsExperience)).toBe('bondi');
    expect(farmer.pigs.length).toBeGreaterThan(warrior.pigs.length);
    expect(farmer.sownDays).toBeGreaterThan(warrior.sownDays);
    expect(farmer.pigCareDays).toBeGreaterThan(warrior.pigCareDays);
  });

  it('균형 잡힌 방침은 굶지 않고 무술과 다음 해의 살림을 모두 얻는다', () => {
    const end = play('균형');
    expect(end.hungryDays).toBe(0);
    expect(armsRankOf(end.armsExperience)).toBe('vigr');
    expect(end.pigs.length).toBeGreaterThan(0);
    expect(end.sownDays).toBeGreaterThan(0);
  });

  it('봄에는 씨를 뿌리는 것과 출진에 맞춰서 몸을 만드는 것 중 하나를 골라야 한다', () => {
    const sower = play('균형');
    const trainer = play('봄 단련');
    expect(trainer.condition).toBeGreaterThan(sower.condition);
    expect(sower.sownDays).toBeGreaterThan(trainer.sownDays);
  });
});
