// 게임 상태의 타입과 초기 상태.
// 코어는 화면과 브라우저에 의존하지 않는다 (DP-4).

import { seasonOf } from './calendar';
import { RULES } from './rules';

/** 평시에 걸어 두는 포커스. 한 번에 하나만 걸 수 있다. */
export type Focus = 'field' | 'fishing' | 'pigs' | 'sword';

export const FOCUSES: readonly Focus[] = ['field', 'fishing', 'pigs', 'sword'];

export interface Pig {
  /** 지금 잡으면 나오는 고기(식량). */
  readonly meat: number;
}

/**
 * 시간이 멈추고 플레이어의 답을 기다리는 지점.
 * - homecoming: 레이드에서 돌아온 날. 첫 포커스를 고른다.
 * - firstFrost, midwinter, thaw, sowing: 계절의 고비.
 * - focusDone: 걸어 둔 포커스로 더 할 일이 없어졌다.
 * - outOfFood: 식량이 떨어졌다.
 * - muster: 출진 소집. 평시가 끝난다.
 */
export type Decision =
  | { readonly kind: 'homecoming' }
  | { readonly kind: 'firstFrost' }
  | { readonly kind: 'midwinter' }
  | { readonly kind: 'thaw' }
  | { readonly kind: 'sowing' }
  | { readonly kind: 'focusDone'; readonly focus: Focus }
  | { readonly kind: 'outOfFood' }
  | { readonly kind: 'muster' };

export interface GameState {
  /** 레이드에서 돌아온 날부터 센 날수. */
  readonly day: number;
  readonly focus: Focus | null;
  /** 답을 기다리는 지점. null이 아니면 시간이 흐르지 않는다. */
  readonly pending: Decision | null;

  /** 곳간의 곡식. 식량은 곡식과 말린 생선, 훈제 고기로 나뉘며, 먹을 때에는 이 순서로 줄어든다. */
  readonly grain: number;
  /** 덕장의 말린 생선. */
  readonly fish: number;
  /** 집에 걸린 훈제 고기. */
  readonly meat: number;
  /** 밭에 서 있는, 아직 거두지 않은 곡식. */
  readonly standingCrop: number;
  /** 봄에 씨를 뿌린 날수. 레이드에서 돌아온 뒤의 수확을 정한다. */
  readonly sownDays: number;
  readonly pigs: readonly Pig[];
  /** 첫서리 뒤에 돼지를 돌본 날수. 레이드에서 돌아온 뒤의 새끼 수를 정한다. */
  readonly pigCareDays: number;
  /** 무술의 경험. 등급은 armsRankOf로 구한다. 줄어들지 않는다. */
  readonly armsExperience: number;
  /** 몸 상태. 음수는 쇠약이고 양수는 날이 선 상태다. 일시적이다. */
  readonly condition: number;
  /** 지금 굶주리고 있는지 여부. 식량이 떨어졌다는 알림은 굶주림이 시작될 때 한 번만 낸다. */
  readonly hungry: boolean;
  /** 굶주린 채 보낸 날수의 합. */
  readonly hungryDays: number;
}

export function createInitialState(): GameState {
  return {
    day: 0,
    focus: null,
    pending: { kind: 'homecoming' },

    grain: RULES.start.grain,
    fish: 0,
    meat: 0,
    standingCrop: RULES.start.standingCrop,
    sownDays: 0,
    pigs: Array.from({ length: RULES.start.pigs }, () => ({ meat: RULES.start.pigMeat })),
    pigCareDays: 0,
    armsExperience: 0,
    condition: 0,
    hungry: false,
    hungryDays: 0,
  };
}

/** 가진 식량의 합. */
export function foodOf(state: GameState): number {
  return state.grain + state.fish + state.meat;
}

/** 지금 걸 수 있는 포커스인지 확인한다. */
export function canFocus(state: GameState, focus: Focus): boolean {
  const season = seasonOf(state.day);
  switch (focus) {
    case 'field':
      // 가을에는 거둘 곡식이 남아 있을 때, 봄에는 파종 때부터 할 수 있다.
      return (season === 'autumn' && state.standingCrop > 0) || season === 'sowing';
    case 'fishing':
    case 'sword':
      return true;
    case 'pigs':
      if (state.pigs.length === 0) return false;
      // 가을에는 살찌울 여지가 있는 돼지가 있을 때에만 할 일이 있다.
      return season !== 'autumn' || state.pigs.some((pig) => pig.meat < RULES.pigMeatMax);
  }
}
