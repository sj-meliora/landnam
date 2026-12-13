// 코어의 상태를 장면에서 어떻게 보여 줄지 정한다. 쌓은 것이 화면에 보이게 하는 규칙이다 (FR-8).

import { seasonOf } from '../core/calendar';
import { RULES } from '../core/rules';
import type { Focus, GameState } from '../core/state';
import type { Place, SceneSeason } from './art';

/** 포커스와 그 일을 하는 곳. */
export const FOCUS_PLACE: Record<Focus, Place> = { field: 'field', fishing: 'rack', pigs: 'pigsty', sword: 'yard' };

export function focusAt(place: Place): Focus | null {
  for (const [focus, at] of Object.entries(FOCUS_PLACE) as [Focus, Place][]) if (at === place) return focus;
  return null;
}

export function sceneSeason(day: number): SceneSeason {
  const season = seasonOf(day);
  if (season === 'autumn') return 'autumn';
  if (season === 'earlyWinter' || season === 'midwinter') return 'winter';
  return 'spring';
}

const level = (amount: number, per: number, max: number): number => Math.min(max, Math.ceil(amount / per));

/** 지금의 살림에 맞는 조각 그림들의 이름. 그리는 순서대로 돌려준다. */
export function placeSprites(state: GameState): string[] {
  const out: string[] = [];
  const season = sceneSeason(state.day);
  if (season === 'autumn') {
    const harvested = 1 - state.standingCrop / RULES.start.standingCrop;
    out.push(`field_h${Math.round(Math.min(1, Math.max(0, harvested)) * 6)}`);
  } else if (season === 'spring' && state.sownDays > 0) {
    out.push(`field_s${Math.min(3, 1 + Math.floor(state.sownDays / 16))}`);
  }
  const meat = level(state.meat, 30, 4);
  if (meat > 0) out.push(`meat_${meat}`);
  const sacks = level(state.grain, 50, 6);
  if (sacks > 0) out.push(`sacks_${sacks}`);
  const exp = state.armsExperience;
  out.push(`yard_${exp >= 300 ? 3 : exp >= RULES.arms.threshold.vigr ? 2 : exp >= 20 ? 1 : 0}`);
  const fish = level(state.fish, 45, 6);
  if (fish > 0) out.push(`fish_${fish}`);
  return out;
}

/** 돼지의 크기. 살찔수록 커진다. */
export function pigScale(meat: number): number {
  return 0.72 + (Math.min(RULES.pigMeatMax, Math.max(RULES.pigMeatMin, meat)) - RULES.pigMeatMin) / (RULES.pigMeatMax - RULES.pigMeatMin) * 0.4;
}
