// 상태를 저장 형식으로 바꾸고 되돌린다 (DP-6).
// 어디에 저장할지는 껍데기가 정한다. 코어는 글자열로 바꾸는 일만 맡는다.

import { FOCUSES, type GameState } from './state';

/** 상태의 구조가 바뀌면 이 번호를 올린다. 번호가 다른 저장은 읽지 않는다. */
export const SAVE_VERSION = 1;

/** 게임 상태와 함께 저장하는, 실제 시각과 게임 날짜의 대응. */
export interface Save {
  readonly state: GameState;
  /** state.day에 해당하는 실제 시각(1970년부터 센 밀리초). 꺼 둔 동안 지난 날수를 계산하는 기준이다. */
  readonly savedAt: number;
}

export function serialize(save: Save): string {
  return JSON.stringify({ version: SAVE_VERSION, savedAt: save.savedAt, state: save.state });
}

/** 저장된 글자열을 되돌린다. 읽을 수 없거나 버전이 다르면 null을 돌려준다. */
export function deserialize(text: string): Save | null {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return null;
  }
  if (!isRecord(data) || data.version !== SAVE_VERSION) return null;
  if (typeof data.savedAt !== 'number' || !isGameState(data.state)) return null;
  return { state: data.state, savedAt: data.savedAt };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

/** 저장된 값이 상태의 모양을 갖췄는지 확인한다. 값의 범위까지 따지지는 않는다. */
function isGameState(value: unknown): value is GameState {
  if (!isRecord(value)) return false;
  const numbers = [
    'cols',
    'rows',
    'day',
    'food',
    'standingCrop',
    'sownDays',
    'pigCareDays',
    'armsExperience',
    'condition',
    'hungryDays',
  ];
  if (!numbers.every((key) => Number.isFinite(value[key]))) return false;
  if (typeof value.hungry !== 'boolean') return false;
  if (value.focus !== null && !FOCUSES.includes(value.focus as never)) return false;
  if (value.pending !== null && !(isRecord(value.pending) && typeof value.pending.kind === 'string')) {
    return false;
  }
  if (!Array.isArray(value.pigs)) return false;
  if (!value.pigs.every((pig) => isRecord(pig) && Number.isFinite(pig.meat))) return false;
  return isRecord(value.house) && isRecord(value.house.origin);
}
